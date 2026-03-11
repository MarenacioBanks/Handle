/**
 * SIP-WebRTC Bridge
 * 
 * Bridges the SIP client with Handle's existing WebRTC implementation.
 * Allows seamless integration of SIP signaling with WebRTC media handling.
 */

import { sipClient, SIPConfig } from './sip-client';
import { webrtcService } from './webrtc';
import { logger } from './logger';

export type CallTransport = 'sip' | 'webrtc' | 'hybrid';

export interface BridgedCallOptions {
  transport: CallTransport;
  targetUri: string;
  hasVideo?: boolean;
  fallbackToWebRTC?: boolean;
}

/**
 * Unified call manager that can use either SIP or WebRTC transport
 */
class SIPWebRTCBridge {
  private preferredTransport: CallTransport = 'hybrid';

  /**
   * Set the preferred transport mechanism
   */
  setPreferredTransport(transport: CallTransport): void {
    this.preferredTransport = transport;
    logger.debug(`[Bridge] Preferred transport set to: ${transport}`);
  }

  /**
   * Get current preferred transport
   */
  getPreferredTransport(): CallTransport {
    return this.preferredTransport;
  }

  /**
   * Initialize SIP client with configuration
   */
  async initializeSIP(config: SIPConfig): Promise<void> {
    try {
      await sipClient.initialize(config);
      logger.info('[Bridge] SIP client initialized');
    } catch (error) {
      console.error('[Bridge] Failed to initialize SIP client:', error);
      throw error;
    }
  }

  /**
   * Make a call using the appropriate transport
   */
  async makeCall(options: BridgedCallOptions): Promise<string> {
    const { transport, targetUri, hasVideo = false, fallbackToWebRTC = true } = options;

    try {
      if (transport === 'sip' || (transport === 'hybrid' && sipClient.getRegistrationState() === 'registered')) {
        logger.debug(`[Bridge] Using SIP transport for call to ${targetUri}`);
        return await sipClient.makeCall(targetUri, hasVideo);
      } else if (transport === 'webrtc' || (transport === 'hybrid' && !fallbackToWebRTC)) {
        logger.debug(`[Bridge] Using WebRTC transport for call to ${targetUri}`);

        // Best-effort WebRTC call initiation.
        // For full control (callbacks, incoming calls, etc.), use `webrtcService` directly.
        const { supabase } = await import('./supabase');
        const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
        if (!data.user) {
          throw new Error('Must be signed in to place a WebRTC call');
        }

        // Initialize signaling with no-op callbacks.
        await webrtcService.initialize(
          data.user.id,
          () => undefined,
          () => undefined,
          () => undefined
        );

        await webrtcService.startCall(
          targetUri,
          'User',
          hasVideo ? 'video' : 'voice',
          () => undefined
        );

        return `webrtc-${targetUri}-${Date.now()}`;
      } else { 
        throw new Error('No available transport for call');
      }
    } catch (error) {
      console.error('[Bridge] Failed to make call:', error);
      
      // Fallback to WebRTC if SIP fails and fallback is enabled
      if (transport === 'sip' && fallbackToWebRTC) {
        logger.warn('[Bridge] Falling back to WebRTC transport');
        return this.makeCall({ ...options, transport: 'webrtc', fallbackToWebRTC: false });
      }
      
      throw error;
    }
  }

  /**
   * Determine if a URI is a SIP address or Handle user ID
   */
  isSIPAddress(uri: string): boolean {
    return uri.includes('@') || uri.startsWith('sip:');
  }

  /**
   * Smart call routing based on URI format
   */
  async smartCall(uri: string, hasVideo: boolean = false): Promise<string> {
    const transport = this.isSIPAddress(uri) ? 'sip' : 'webrtc';
    
    return this.makeCall({
      transport,
      targetUri: uri,
      hasVideo,
      fallbackToWebRTC: true,
    });
  }

  /**
   * Check if SIP is available
   */
  isSIPAvailable(): boolean {
    return sipClient.getRegistrationState() === 'registered';
  }

  /**
   * Check if WebRTC is available
   */
  isWebRTCAvailable(): boolean {
    // WebRTC calling in this app relies on Supabase Realtime for signaling.
    // We don't currently expose a reliable runtime "connected" signal here, so treat as available.
    return true;
  }

  /**
   * Get available transports
   */
  getAvailableTransports(): CallTransport[] {
    const transports: CallTransport[] = [];
    
    if (this.isSIPAvailable()) {
      transports.push('sip');
    }
    
    if (this.isWebRTCAvailable()) {
      transports.push('webrtc');
    }
    
    if (transports.length > 1) {
      transports.push('hybrid');
    }
    
    return transports;
  }
}

// Export singleton instance
export const sipWebRTCBridge = new SIPWebRTCBridge();
