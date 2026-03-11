import { supabase, isSupabaseConfigured } from './supabase';

export type DevicePlatform = 'ios' | 'android' | 'web' | 'unknown';

export type UpsertDeviceArgs = {
  userId: string;
  deviceId: string;
  platform: DevicePlatform;
  expoPushToken?: string | null;
  fcmToken?: string | null;
  apnsToken?: string | null;
  appVersion?: string | null;
  deviceModel?: string | null;
  lastSeen?: string;
};

export class DeviceRegistry {
  async upsertDevice(args: UpsertDeviceArgs): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      // Local/prototype mode
      return;
    }

    const payload = {
      user_id: args.userId,
      device_id: args.deviceId,
      platform: args.platform,
      expo_push_token: args.expoPushToken ?? null,
      fcm_token: args.fcmToken ?? null,
      apns_token: args.apnsToken ?? null,
      app_version: args.appVersion ?? null,
      device_model: args.deviceModel ?? null,
      last_seen: args.lastSeen ?? new Date().toISOString(),
    };

    const { error } = await supabase
      .from('devices')
      .upsert(payload, { onConflict: 'user_id,device_id' });

    if (error) {
      throw new Error(error.message);
    }
  }

  async touchDevice(userId: string, deviceId: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;

    const { error } = await supabase
      .from('devices')
      .update({ last_seen: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('device_id', deviceId);

    if (error) {
      throw new Error(error.message);
    }
  }
}

export const deviceRegistry = new DeviceRegistry();
