/**
 * Pure validation helpers for SIP config. Kept RN-free so it can be used in node-based smoke tests.
 */
export function validateSIPConfig(config: { websocketUrl: string }, env: { nodeEnv?: string } = {}): void {
  const nodeEnv = env.nodeEnv ?? process.env.NODE_ENV;

  if (nodeEnv === 'production') {
    if (!config.websocketUrl?.startsWith('wss://')) {
      throw new Error('SIP WebSocket URL must use wss:// in production');
    }
  }
}
