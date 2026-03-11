import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_STORAGE_KEY = 'handle.device_id.v1';

function fallbackRandomId(): string {
  // Not cryptographically secure; sufficient for a stable per-install identifier.
  const rand = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return `${rand()}-${rand()}-${Date.now().toString(16)}`;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing) return existing;

  const fromCrypto = (globalThis as any).crypto?.randomUUID?.();
  const deviceId = typeof fromCrypto === 'string' ? fromCrypto : fallbackRandomId();

  await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
  return deviceId;
}
