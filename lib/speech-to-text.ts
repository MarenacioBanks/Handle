/**
 * Real-time Speech-to-Text Service
 *
 * Uses the Web Speech API on web/desktop and degrades gracefully on native
 * (react-native-webrtc dev builds don't expose SpeechRecognition; a future
 * integration with Whisper streaming can plug in here via the same interface).
 */

export type STTLanguage =
  | 'en-US'
  | 'en-GB'
  | 'es-ES'
  | 'fr-FR'
  | 'de-DE'
  | 'zh-CN'
  | 'ja-JP'
  | 'pt-BR'
  | 'ar-SA'
  | 'hi-IN';

export interface STTSegment {
  text: string;
  isFinal: boolean;
  confidence: number;
  speakerId?: string;
  timestamp: number;
}

export interface STTOptions {
  language?: STTLanguage;
  interimResults?: boolean;
  maxAlternatives?: number;
  continuousMode?: boolean;
}

type TranscriptCallback = (segment: STTSegment) => void;
type ErrorCallback = (error: string) => void;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getSpeechRecognition = (): any | null => {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

class SpeechToTextService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private recognition: any = null;
  private isListening = false;
  private sessionTranscript: STTSegment[] = [];
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private currentOptions: STTOptions = {};
  private onTranscriptCb: TranscriptCallback | null = null;
  private onErrorCb: ErrorCallback | null = null;

  get isAvailable(): boolean {
    return getSpeechRecognition() !== null;
  }

  get isActive(): boolean {
    return this.isListening;
  }

  get fullTranscript(): string {
    return this.sessionTranscript
      .filter((s) => s.isFinal)
      .map((s) => s.text)
      .join(' ')
      .trim();
  }

  start(
    onTranscript: TranscriptCallback,
    onError: ErrorCallback,
    options: STTOptions = {}
  ): boolean {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
      onError('Speech recognition not supported on this platform');
      return false;
    }

    this.onTranscriptCb = onTranscript;
    this.onErrorCb = onError;
    this.currentOptions = options;
    this.sessionTranscript = [];

    this._createAndStart(SpeechRecognition, options, onTranscript, onError);
    return true;
  }

  private _createAndStart(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    SpeechRecognition: any,
    options: STTOptions,
    onTranscript: TranscriptCallback,
    onError: ErrorCallback
  ) {
    if (this.recognition) {
      try { this.recognition.abort(); } catch { /* ignore */ }
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = options.language ?? 'en-US';
    this.recognition.interimResults = options.interimResults ?? true;
    this.recognition.maxAlternatives = options.maxAlternatives ?? 1;
    this.recognition.continuous = options.continuousMode ?? true;

    this.recognition.onstart = () => {
      this.isListening = true;
    };

    this.recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const best = result[0];
        const segment: STTSegment = {
          text: best.transcript,
          isFinal: result.isFinal,
          confidence: best.confidence ?? 1,
          timestamp: Date.now(),
        };

        if (result.isFinal) {
          this.sessionTranscript.push(segment);
        }
        onTranscript(segment);
      }
    };

    this.recognition.onerror = (event: any) => {
      // 'no-speech' is informational, not a fatal error — restart silently.
      if (event.error === 'no-speech') {
        this._scheduleRestart(SpeechRecognition, options, onTranscript, onError);
        return;
      }
      this.isListening = false;
      onError(event.error ?? 'Unknown STT error');
    };

    this.recognition.onend = () => {
      this.isListening = false;
      // Auto-restart unless stop() was called explicitly.
      if (this.onTranscriptCb && options.continuousMode !== false) {
        this._scheduleRestart(SpeechRecognition, options, onTranscript, onError);
      }
    };

    try {
      this.recognition.start();
    } catch (err) {
      onError(`Failed to start recognition: ${err}`);
    }
  }

  private _scheduleRestart(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    SpeechRecognition: any,
    options: STTOptions,
    onTranscript: TranscriptCallback,
    onError: ErrorCallback,
    delayMs = 300
  ) {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => {
      if (this.onTranscriptCb) {
        this._createAndStart(SpeechRecognition, options, onTranscript, onError);
      }
    }, delayMs);
  }

  stop() {
    this.onTranscriptCb = null;
    this.onErrorCb = null;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try { this.recognition.stop(); } catch { /* ignore */ }
      this.recognition = null;
    }
    this.isListening = false;
  }

  /** Change language mid-call (restarts recognition). */
  setLanguage(lang: STTLanguage) {
    if (!this.isListening || !this.onTranscriptCb || !this.onErrorCb) return;
    const prev = this.currentOptions;
    this.stop();
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return;
    this.currentOptions = { ...prev, language: lang };
    this._createAndStart(
      SpeechRecognition,
      this.currentOptions,
      this.onTranscriptCb!,
      this.onErrorCb!
    );
  }

  clearSession() {
    this.sessionTranscript = [];
  }

  getSessionSegments(): STTSegment[] {
    return [...this.sessionTranscript];
  }
}

export const speechToTextService = new SpeechToTextService();
