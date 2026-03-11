import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TacticalBootSequence } from '@/components/tactical/TacticalBootSequence';
import { useDeviceRegistration } from '@/hooks/useDeviceRegistration';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [showBootSequence, setShowBootSequence] = useState(true);

  // Register/heartbeat this device when signed in (no-op without Supabase).
  useDeviceRegistration();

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
