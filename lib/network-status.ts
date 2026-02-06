import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'offline';
export type ConnectionState = 'connected' | 'connecting' | 'disconnected';

export interface NetworkMetrics {
  latency: number; // ms
  quality: NetworkQuality;
  connectionState: ConnectionState;
  lastHeartbeat: Date;
}

/**
 * Network Status Service
 *
 * Monitors network connectivity and quality for the tactical network
 */
class NetworkStatusService {
  private latency: number = 0;
  private quality: NetworkQuality = 'good';
  private connectionState: ConnectionState = 'disconnected';
  private lastHeartbeat: Date = new Date();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private listeners: Array<(metrics: NetworkMetrics) => void> = [];

  /**
   * Start monitoring network status
   */
  startMonitoring() {
    // Check connection state
    this.checkConnectionState();

    // Start heartbeat monitoring
    this.startHeartbeat();

    // Monitor Supabase connection status via session checks
    // Note: Supabase Realtime doesn't expose onConnStateChange in v2
    // We'll monitor connection through heartbeat and session status
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Start heartbeat to measure latency
   */
  private startHeartbeat() {
    this.heartbeatInterval = setInterval(async () => {
      const start = Date.now();

      try {
        // Simple ping to Supabase
        await supabase.from('_heartbeat').select('count').limit(1).single();
        const end = Date.now();
        this.latency = end - start;
        this.lastHeartbeat = new Date();

        // Calculate quality based on latency
        if (this.latency < 50) {
          this.quality = 'excellent';
        } else if (this.latency < 100) {
          this.quality = 'good';
        } else if (this.latency < 200) {
          this.quality = 'fair';
        } else {
          this.quality = 'poor';
        }

        this.connectionState = 'connected';
      } catch (error) {
        console.error('Heartbeat failed:', error);
        this.quality = 'offline';
        this.connectionState = 'disconnected';
      }

      this.notifyListeners();
    }, 5000); // Check every 5 seconds
  }

  /**
   * Check initial connection state
   */
  private async checkConnectionState() {
    try {
      const { data: session } = await supabase.auth.getSession();
      this.connectionState = session ? 'connected' : 'disconnected';
    } catch (error) {
      this.connectionState = 'disconnected';
    }
  }

  /**
   * Subscribe to network status changes
   */
  subscribe(callback: (metrics: NetworkMetrics) => void): () => void {
    this.listeners.push(callback);

    // Return unsubscribe function
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  /**
   * Notify all listeners of status change
   */
  private notifyListeners() {
    const metrics: NetworkMetrics = {
      latency: this.latency,
      quality: this.quality,
      connectionState: this.connectionState,
      lastHeartbeat: this.lastHeartbeat,
    };

    this.listeners.forEach((listener) => listener(metrics));
  }

  /**
   * Get current metrics
   */
  getMetrics(): NetworkMetrics {
    return {
      latency: this.latency,
      quality: this.quality,
      connectionState: this.connectionState,
      lastHeartbeat: this.lastHeartbeat,
    };
  }

  /**
   * Perform speed test
   */
  async performSpeedTest(): Promise<{ downloadSpeed: number; uploadSpeed: number }> {
    // Simulate speed test (in production, implement actual test)
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          downloadSpeed: Math.random() * 50 + 10, // Mbps
          uploadSpeed: Math.random() * 20 + 5, // Mbps
        });
      }, 2000);
    });
  }
}

export const networkStatusService = new NetworkStatusService();

/**
 * React Hook for network status
 */
export function useNetworkStatus() {
  const [metrics, setMetrics] = useState<NetworkMetrics>({
    latency: 0,
    quality: 'good',
    connectionState: 'disconnected',
    lastHeartbeat: new Date(),
  });

  useEffect(() => {
    networkStatusService.startMonitoring();
    const unsubscribe = networkStatusService.subscribe(setMetrics);

    return () => {
      unsubscribe();
      networkStatusService.stopMonitoring();
    };
  }, []);

  return metrics;
}
