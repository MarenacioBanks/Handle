import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

export type ExpoPushTokenState = {
  /** Expo push token (used with Expo push service). */
  token: string | null;
  /** Native device push token (FCM on Android, APNS on iOS). */
  deviceToken: {
    type: 'fcm' | 'apns' | 'unknown';
    token: string | null;
  };
  status: 'unknown' | 'granted' | 'denied';
  error: string | null;
  isLoading: boolean;
};

function getProjectId(): string | undefined {
  // Prefer EAS projectId if available.
  const easId = (Constants.expoConfig as any)?.extra?.eas?.projectId;
  if (typeof easId === 'string') return easId;

  // Fallback: allow env-based project id.
  const envId = process.env.EXPO_PUBLIC_PROJECT_ID;
  if (typeof envId === 'string' && envId.length > 0) return envId;

  return undefined;
}

export function useExpoPushToken(): ExpoPushTokenState {
  const [token, setToken] = useState<string | null>(null);
  const [deviceToken, setDeviceToken] = useState<{ type: 'fcm' | 'apns' | 'unknown'; token: string | null }>({
    type: 'unknown',
    token: null,
  });
  const [status, setStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      // Push tokens are not supported on web in the same way.
      if (Platform.OS === 'web') {
        setIsLoading(false);
        return;
      }

      // As of Expo SDK 53+, Android remote push notifications are not available in Expo Go.
      // Attempting to call token APIs throws a runtime error.
      const isExpoGo =
        (Constants as any).appOwnership === 'expo' || (Constants as any).executionEnvironment === 'storeClient';

      if (Platform.OS === 'android' && isExpoGo) {
        setIsLoading(false);
        setError(
          'Push notifications are not available in Expo Go on Android (SDK 53+). Use a development build.'
        );
        return;
      }

      setIsLoading(true);
      try {
        const settings = await Notifications.getPermissionsAsync();
        let finalStatus = settings.status;

        if (finalStatus !== 'granted') {
          const req = await Notifications.requestPermissionsAsync();
          finalStatus = req.status;
        }

        if (cancelled) return;

        if (finalStatus !== 'granted') {
          setStatus('denied');
          setToken(null);
          return;
        }

        setStatus('granted');

        // 1) Native device token (FCM/APNS)
        try {
          const native = await Notifications.getDevicePushTokenAsync();
          if (!cancelled) {
            const t = native.type === 'fcm' || native.type === 'apns' ? native.type : 'unknown';
            setDeviceToken({ type: t, token: native.data ?? null });
          }
        } catch {
          // ignore (not available in simulator/dev client)
        }

        // 2) Expo push token
        const projectId = getProjectId();
        const tokenResp = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );

        if (!cancelled) {
          setToken(tokenResp.data);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, []);

  return { token, deviceToken, status, error, isLoading };
}
