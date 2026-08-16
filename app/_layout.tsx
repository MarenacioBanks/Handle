import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TacticalBootSequence } from '@/components/tactical/TacticalBootSequence';
import { useDeviceRegistration } from '@/hooks/useDeviceRegistration';
import { useIncomingCallListener } from '@/hooks/useIncomingCallListener';

SplashScreen.preventAutoHideAsync();

// `react-native-webrtc` ships its own RTCPeerConnection/RTCSessionDescription/
// mediaDevices implementations, but libraries that reference the browser
// globals directly (sip.js's default SessionDescriptionHandler does `new
// RTCPeerConnection(...)` with no import) only work if those globals exist.
// `registerGlobals()` installs them on `global` — without this call, every
// SIP call on iOS/Android fails to ever get a peer connection, so neither
// side's audio ever flows. Must run once, before anything touches SIP or
// WebRTC, and only on native (the web build already has real browser globals).
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react-native-webrtc').registerGlobals();
  } catch (err) {
    console.warn('[App] Failed to register react-native-webrtc globals:', err);
  }
}

export default function RootLayout() {
  const [showBootSequence, setShowBootSequence] = useState(true);

  // Register/heartbeat this device when signed in (no-op without Supabase).
  useDeviceRegistration();

  // Listen for incoming calls app-wide, not just while on a call screen.
  useIncomingCallListener();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile-setup" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="ping/[id]" />
        <Stack.Screen name="post/[id]" />
        <Stack.Screen name="voice-call/[id]" />
        <Stack.Screen name="video-call/[id]" />
        <Stack.Screen name="email/[id]" />
        <Stack.Screen name="beta-feedback" />
        <Stack.Screen
          name="incoming-call"
          options={{
            presentation: 'fullScreenModal',
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="call-summary"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
      {showBootSequence && (
        <TacticalBootSequence onComplete={() => setShowBootSequence(false)} />
      )}
    </SafeAreaProvider>
  );
}
