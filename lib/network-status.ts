import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';

export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'offline' | 'unconfigured';
export type ConnectionState = 'connected' | 'connecting' | 'disconnected' | 'unconfigured';

export interface NetworkMetrics {
  latency: number; // ms
  quality: NetworkQuality;
  connectionState: ConnectionState;
  lastHeartbeat: Date;
}

/**
 * Network Status Service
 *
 * Monitors network connectivity and quality for the tactical network.
 * When Supabase is not configured, reports 'unconfigured' state without errors.
 */
class NetworkStatusService {
  private latency: number = 0;
  private quality: NetworkQuality = isSupabaseConfigured ? 'good' : 'unconfigured';
  private connectionState: ConnectionState = isSupabaseConfigured ? 'disconnected' : 'unconfigured';
  private lastHeartbeat: Date = new Date();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private listeners: Array<(metrics: NetworkMetrics) => void> = [];

  /**
   * Start monitoring network status
   */
  startMonitoring() {
    if (!isSupabaseConfigured) {
      // In unconfigured mode, immediately notify listeners of the static state
      this.quality = 'unconfigured';
      this.connectionState = 'unconfigured';
      this.notifyListeners();
      return;
    }

    // Check connection state
    this.checkConnectionState();

    // Start heartbeat monitoring
    this.startHeartbeat();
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
    const client = supabase;
    if (!client) return;

    this.heartbeatInterval = setInterval(async () => {
      const start = Date.now();

      try {
        // Simple ping to Supabase
        await client.from('_heartbeat').select('count').limit(1).single();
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
      } catch {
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
    const client = supabase;
    if (!client) {
      this.connectionState = 'unconfigured';
      return;
    }

    try {
      const { data: session } = await client.auth.getSession();
      this.connectionState = session ? 'connected' : 'disconnected';
    } catch {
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
    if (!isSupabaseConfigured) {
      return { downloadSpeed: 0, uploadSpeed: 0 };
    }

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
    quality: isSupabaseConfigured ? 'good' : 'unconfigured',
    connectionState: isSupabaseConfigured ? 'disconnected' : 'unconfigured',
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
