/**
 * Call Recording Service
 *
 * Records local + remote audio/video streams using the MediaRecorder API
 * (available in browsers and Expo web). Saves recordings to Supabase Storage
 * under the `call-recordings` bucket, keyed by call record ID.
 *
 * On native (without a browser MediaRecorder), the service degrades to a
 * no-op — a future native bridge (e.g. expo-av) can replace the inner impl.
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { logger } from './logger';

export interface RecordingResult {
  storagePath: string | null;
  localBlob: Blob | null;
  durationMs: number;
  sizeBytes: number;
}

type RecordingState = 'idle' | 'recording' | 'stopping' | 'stopped';

const getMediaRecorder = () => {
  if (typeof window !== 'undefined' && typeof (window as any).MediaRecorder !== 'undefined') {
    return (window as any).MediaRecorder as typeof MediaRecorder;
  }
  return null;
};

/** Pick the best supported MIME type for recording. */
const pickMimeType = (): string => {
  const MR = getMediaRecorder();
  if (!MR) return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((c) => MR.isTypeSupported(c)) ?? '';
};

class CallRecorderService {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startTime = 0;
  private state: RecordingState = 'idle';
  private mixedStream: MediaStream | null = null;

  get isAvailable(): boolean {
    return getMediaRecorder() !== null;
  }

  get recordingState(): RecordingState {
    return this.state;
  }

  /**
   * Start recording. Pass both local and remote streams; they are mixed into
   * a single AudioContext graph before being fed to MediaRecorder.
   */
  start(localStream: MediaStream | null, remoteStream: MediaStream | null): boolean {
    if (!this.isAvailable) {
      logger.warn('[CallRecorder] MediaRecorder not available on this platform');
      return false;
    }
    if (this.state === 'recording') {
      logger.warn('[CallRecorder] Already recording');
      return false;
    }

    try {
      const mimeType = pickMimeType();
      const streamToRecord = this._buildMixedStream(localStream, remoteStream);
      if (!streamToRecord) {
        logger.warn('[CallRecorder] No streams available to record');
        return false;
      }

      this.mixedStream = streamToRecord;
      this.chunks = [];
      this.startTime = Date.now();

      const options: MediaRecorderOptions = mimeType ? { mimeType } : {};
      this.recorder = new MediaRecorder(streamToRecord, options);

      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };

      this.recorder.onerror = (e) => {
        logger.error('[CallRecorder] MediaRecorder error:', e);
        this.state = 'stopped';
      };

      this.recorder.start(1000); // collect chunks every 1 s
      this.state = 'recording';
      logger.info('[CallRecorder] Recording started, mimeType:', mimeType || 'browser-default');
      return true;
    } catch (err) {
      logger.error('[CallRecorder] Failed to start:', err);
      this.state = 'idle';
      return false;
    }
  }

  /** Stop recording and return the result. */
  async stop(): Promise<RecordingResult> {
    const empty: RecordingResult = { storagePath: null, localBlob: null, durationMs: 0, sizeBytes: 0 };
    if (!this.recorder || this.state !== 'recording') return empty;

    this.state = 'stopping';

    return new Promise((resolve) => {
      this.recorder!.onstop = () => {
        const durationMs = Date.now() - this.startTime;
        const mimeType = this.recorder?.mimeType ?? pickMimeType();
        const blob = new Blob(this.chunks, { type: mimeType });
        this.chunks = [];
        this.state = 'stopped';
        this._stopMixedStream();
        logger.info('[CallRecorder] Recording stopped, size:', blob.size, 'bytes, duration:', durationMs, 'ms');
        resolve({ storagePath: null, localBlob: blob, durationMs, sizeBytes: blob.size });
      };
      this.recorder!.stop();
    });
  }

  /**
   * Upload a recording blob to Supabase Storage.
   * Returns the storage path or null on failure.
   */
  async uploadToStorage(blob: Blob, callRecordId: string, userId: string): Promise<string | null> {
    if (!isSupabaseConfigured || !supabase) {
      logger.warn('[CallRecorder] Supabase not configured — skipping upload');
      return null;
    }

    try {
      const ext = blob.type.includes('webm') ? 'webm' : blob.type.includes('ogg') ? 'ogg' : 'mp4';
      const path = `${userId}/${callRecordId}.${ext}`;

      const { error } = await supabase.storage
        .from('call-recordings')
        .upload(path, blob, {
          contentType: blob.type,
          upsert: true,
        });

      if (error) {
        logger.error('[CallRecorder] Upload error:', error);
        return null;
      }

      logger.info('[CallRecorder] Uploaded to:', path);
      return path;
    } catch (err) {
      logger.error('[CallRecorder] Upload threw:', err);
      return null;
    }
  }

  /** Save recording metadata to the call_recordings table. */
  async saveRecord(params: {
    callRecordId: string | null;
    userId: string;
    storagePath: string;
    durationMs: number;
    transcript?: string;
  }): Promise<string | null> {
    if (!isSupabaseConfigured || !supabase) return null;

    try {
      const { data, error } = await (supabase as any)
        .from('call_recordings')
        .insert({
          call_record_id: params.callRecordId,
          user_id: params.userId,
          storage_path: params.storagePath,
          duration_seconds: Math.round(params.durationMs / 1000),
          transcript: params.transcript ?? null,
        })
        .select('id')
        .single();

      if (error) throw error;
      return data?.id ?? null;
    } catch (err) {
      logger.warn('[CallRecorder] saveRecord failed:', err);
      return null;
    }
  }

  /** Convenience: stop → upload → persist record in one call. */
  async stopAndSave(params: {
    callRecordId: string | null;
    userId: string;
    transcript?: string;
  }): Promise<{ recordingId: string | null; storagePath: string | null }> {
    const result = await this.stop();
    if (!result.localBlob || result.sizeBytes === 0) {
      return { recordingId: null, storagePath: null };
    }

    const path = await this.uploadToStorage(result.localBlob, params.callRecordId ?? 'unknown', params.userId);
    if (!path) return { recordingId: null, storagePath: null };

    const recordingId = await this.saveRecord({
      callRecordId: params.callRecordId,
      userId: params.userId,
      storagePath: path,
      durationMs: result.durationMs,
      transcript: params.transcript,
    });

    return { recordingId, storagePath: path };
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  /** Mix local + remote streams into one using the Web Audio API. */
  private _buildMixedStream(
    local: MediaStream | null,
    remote: MediaStream | null
  ): MediaStream | null {
    const AudioContext = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    const hasTracks = (s: MediaStream | null) => s && s.getTracks().length > 0;

    if (!hasTracks(local) && !hasTracks(remote)) return null;

    // If only one stream, use it directly.
    if (!hasTracks(local)) return remote!;
    if (!hasTracks(remote)) return local!;

    // Mix via AudioContext when both exist.
    if (!AudioContext) {
      // Fall back to local stream only (no mixing available).
      return local!;
    }

    try {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();

      [local!, remote!].forEach((stream) => {
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length) {
          const source = ctx.createMediaStreamSource(new MediaStream(audioTracks));
          source.connect(dest);
        }
      });

      // Include video tracks from local stream if present.
      const videoTracks = local!.getVideoTracks();
      const mixed = new MediaStream([...dest.stream.getAudioTracks(), ...videoTracks]);
      this.mixedStream = mixed;
      return mixed;
    } catch {
      return local!;
    }
  }

  private _stopMixedStream() {
    if (this.mixedStream) {
      this.mixedStream.getTracks().forEach((t) => {
        try { t.stop(); } catch { /* ignore */ }
      });
      this.mixedStream = null;
    }
  }
}

export const callRecorder = new CallRecorderService();
