import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';

import { useUser } from '@/hooks/useUser';
import { useExpoPushToken } from '@/hooks/useExpoPushToken';
import { deviceRegistry } from '@/lib/device-registry';
import { getOrCreateDeviceId } from '@/lib/device-id';

function getAppVersion(): string | null {
  // expoConfig is the modern field; fall back to manifest if present.
  const v = (Constants.expoConfig as any)?.version ?? (Constants.manifest as any)?.version;
  return typeof v === 'string' ? v : null;
}

export function useDeviceRegistration() {
  const { user } = useUser();
  const { token: expoPushToken, deviceToken } = useExpoPushToken();
  const heartbeatTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      if (!user) return;

      const deviceId = await getOrCreateDeviceId();
      if (cancelled) return;

      const platform = ((): 'ios' | 'android' | 'web' | 'unknown' => {
        if (Platform.OS === 'ios') return 'ios';
        if (Platform.OS === 'android') return 'android';
        if (Platform.OS === 'web') return 'web';
        return 'unknown';
      })();

      try {
        await deviceRegistry.upsertDevice({
          userId: user.id,
          deviceId,
          platform,
          appVersion: getAppVersion(),
          expoPushToken: expoPushToken ?? null,
          fcmToken: deviceToken.type === 'fcm' ? deviceToken.token : null,
          apnsToken: deviceToken.type === 'apns' ? deviceToken.token : null,
        });
      } catch (e) {
        console.warn('[DeviceRegistration] upsertDevice failed:', e);
      }

      // Heartbeat every 5 minutes
      if (heartbeatTimer.current) clearInterval(heartbeatTimer.current);
      heartbeatTimer.current = setInterval(() => {
        deviceRegistry.touchDevice(user.id, deviceId).catch((e) => {
          console.warn('[DeviceRegistration] touchDevice failed:', e);
        });
      }, 5 * 60 * 1000);

      // Touch on foreground
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          deviceRegistry.touchDevice(user.id, deviceId).catch(() => undefined);
        }
      });

      return () => {
        sub.remove();
      };
    };

    let cleanupForeground: (() => void) | undefined;
    start().then((maybeCleanup) => {
      cleanupForeground = maybeCleanup as any;
    });

    return () => {
      cancelled = true;
      cleanupForeground?.();
      if (heartbeatTimer.current) {
        clearInterval(heartbeatTimer.current);
        heartbeatTimer.current = null;
      }
    };
  }, [user?.id, expoPushToken, deviceToken.type, deviceToken.token]);
}
