import { createElement, useEffect, useRef } from 'react';
import { Platform, StyleSheet, ViewStyle } from 'react-native';

// `react-native-webrtc` is native-only. Guard behind a runtime require so the
// web bundle never tries to resolve it (same pattern used in lib/webrtc.ts).
const RTCView: any = (() => {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-webrtc').RTCView;
  } catch {
    return null;
  }
})();

interface CallMediaViewProps {
  /** The MediaStream to play. Renders nothing when null. */
  stream: MediaStream | null;
  /**
   * Audio-only streams (voice calls) don't need a visible surface — on web we
   * still need a real <audio> element to get playback, but it stays invisible.
   * On native, remote/local audio tracks play through the device's active
   * audio route automatically once attached to the peer connection, so no
   * view is rendered at all.
   */
  audioOnly?: boolean;
  /** Mute playback — use for the local preview so you don't hear your own mic. */
  muted?: boolean;
  mirror?: boolean;
  objectFit?: 'cover' | 'contain';
  style?: ViewStyle;
}

/**
 * Cross-platform "media sink" — actually renders a MediaStream so its audio
 * (and video) plays back.
 *
 * Without this, `ontrack`/remote-stream callbacks fire and the peer
 * connection carries audio just fine, but nothing ever consumes the
 * stream — so neither side hears or sees the other. This is the single
 * element that has to exist somewhere in the tree for a call to be audible.
 */
export function CallMediaView({
  stream,
  audioOnly,
  muted,
  mirror,
  objectFit = 'cover',
  style,
}: CallMediaViewProps) {
  if (Platform.OS === 'web') {
    return (
      <WebMediaView
        stream={stream}
        audioOnly={audioOnly}
        muted={muted}
        mirror={mirror}
        objectFit={objectFit}
        style={style}
      />
    );
  }

  // Native: audio plays automatically via the device's audio session once
  // the track is attached to the RTCPeerConnection — no view required.
  if (audioOnly || !stream || !RTCView) return null;

  return (
    <RTCView
      streamURL={(stream as any).toURL()}
      style={[styles.fill, style]}
      objectFit={objectFit}
      mirror={mirror}
      zOrder={0}
    />
  );
}

/** Web implementation — raw DOM <audio>/<video> with `srcObject` wired via ref. */
function WebMediaView({
  stream,
  audioOnly,
  muted,
  mirror,
  objectFit,
  style,
}: CallMediaViewProps) {
  const ref = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = ref.current as any;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream ?? null;
    }
    if (stream) {
      // Some browsers need an explicit play() call after srcObject changes,
      // especially when the stream arrives after the element already mounted.
      el.play?.().catch(() => {
        // Autoplay can be blocked before any user gesture on the page — the
        // call screens are only reachable via a tap, so this is best-effort.
      });
    }
  }, [stream]);

  const domStyle: any = audioOnly
    ? { position: 'absolute', width: 1, height: 1, opacity: 0 }
    : {
        width: '100%',
        height: '100%',
        objectFit: objectFit ?? 'cover',
        transform: mirror ? 'scaleX(-1)' : undefined,
        ...(style as any),
      };

  return createElement(audioOnly ? 'audio' : 'video', {
    ref,
    autoPlay: true,
    playsInline: true,
    muted: !!muted,
    style: domStyle,
  });
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
