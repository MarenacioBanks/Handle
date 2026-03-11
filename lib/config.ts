import { isSupabaseConfigured, getMissingConfigKeys } from './supabase';

export type SystemStatus = 'operational' | 'degraded' | 'offline';

export interface ConfigStatus {
  /** Overall system status */
  systemStatus: SystemStatus;
  /** Whether the cloud backend (Supabase) is configured */
  cloudConfigured: boolean;
  /** Whether the AI backend (Newell) is configured */
  aiConfigured: boolean;
  /** Whether SIP/VOIP is configured */
  sipConfigured: boolean;
  /** Human-readable status label for the tactical HUD */
  statusLabel: string;
  /** List of missing environment variable keys */
  missingKeys: string[];
  /** Features that are available in current mode */
  availableFeatures: string[];
  /** Features that require cloud configuration */
  unavailableFeatures: string[];
}

/**
 * Validates the current application configuration and returns a
 * comprehensive status report for the UI layer.
 */
export function getConfigStatus(): ConfigStatus {
  const cloudConfigured = isSupabaseConfigured;
  const aiConfigured = Boolean(process.env.EXPO_PUBLIC_NEWELL_API_URL);
  const sipConfigured = Boolean(
    process.env.EXPO_PUBLIC_SIP_WEBSOCKET_URL && 
    process.env.EXPO_PUBLIC_SIP_DOMAIN
  );

  const agoraConfigured = Boolean(process.env.EXPO_PUBLIC_AGORA_APP_ID);
  const missingKeys = getMissingConfigKeys();

  let systemStatus: SystemStatus;
  let statusLabel: string;

  if (cloudConfigured && aiConfigured) {
    systemStatus = 'operational';
    statusLabel = 'All Systems Operational';
  } else if (cloudConfigured || aiConfigured) {
    systemStatus = 'degraded';
    statusLabel = 'Partial Systems Online';
  } else {
    systemStatus = 'offline';
    statusLabel = 'Local Prototype Mode';
  }

  const availableFeatures: string[] = ['UI Navigation', 'Boot Sequence', 'Visual Theme'];
  const unavailableFeatures: string[] = [];

  if (cloudConfigured) {
    availableFeatures.push('Real-time Messaging', 'Presence Tracking', 'VoIP Signaling', 'Feed', 'Pings');
  } else {
    unavailableFeatures.push('Real-time Messaging', 'Presence Tracking', 'VoIP Signaling', 'Feed', 'Pings');
  }

  if (aiConfigured) {
    availableFeatures.push('AI Smart Replies', 'Tone Analysis', 'Intelligence Reports');
  } else {
    unavailableFeatures.push('AI Smart Replies', 'Tone Analysis', 'Intelligence Reports');
  }

  if (sipConfigured) {
    availableFeatures.push('SIP/VOIP Calls', 'Asterisk Integration', 'PSTN Gateway');
  } else {
    unavailableFeatures.push('SIP/VOIP Calls', 'Asterisk Integration', 'PSTN Gateway');
  }

  if (agoraConfigured) {
    availableFeatures.push('Agora Web Calls');
  } else {
    unavailableFeatures.push('Agora Web Calls');
  }

  return {
    systemStatus,
    cloudConfigured,
    aiConfigured,
    sipConfigured,
    statusLabel,
    missingKeys,
    availableFeatures,
    unavailableFeatures,
  };
}
