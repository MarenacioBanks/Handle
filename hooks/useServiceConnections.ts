import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Database } from '@/lib/database.types';
import * as Haptics from 'expo-haptics';

type ServiceConnection = Database['public']['Tables']['service_connections']['Row'];

export function useServiceConnections(userId: string) {
  const [services, setServices] = useState<ServiceConnection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!userId || !isSupabaseConfigured || !client) {
      setIsLoading(false);
      return;
    }

    // Fetch initial service connections
    const fetchServices = async () => {
      try {
        const { data, error } = await client
          .from('service_connections')
          .select('*')
          .eq('user_id', userId)
          .order('connected_at', { ascending: false });

        if (error) throw error;
        setServices(data || []);
      } catch (err) {
        setError(err as Error);
        console.error('Error fetching services:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchServices();

    // Subscribe to real-time updates
    const channel = client
      .channel('service-connections-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_connections',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setServices((prev) => [payload.new as ServiceConnection, ...prev]);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } else if (payload.eventType === 'UPDATE') {
            setServices((prev) =>
              prev.map((service) =>
                service.id === payload.new.id ? (payload.new as ServiceConnection) : service
              )
            );
          } else if (payload.eventType === 'DELETE') {
            setServices((prev) => prev.filter((service) => service.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId]);

  const connectService = async (
    serviceType: 'email' | 'social_media',
    serviceName: string,
    serviceIdentifier: string
  ) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');
    try {
      const { error } = await client.from('service_connections').insert({
        user_id: userId,
        service_type: serviceType,
        service_name: serviceName,
        service_identifier: serviceIdentifier,
        status: 'active',
        last_sync: new Date().toISOString(),
      });

      if (error) throw error;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Error connecting service:', err);
      throw err;
    }
  };

  const disconnectService = async (serviceId: string) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');
    try {
      const { error } = await client
        .from('service_connections')
        .update({ status: 'disconnected' })
        .eq('id', serviceId);

      if (error) throw error;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error('Error disconnecting service:', err);
      throw err;
    }
  };

  const updateServiceStatus = async (
    serviceId: string,
    status: 'active' | 'needs_reauth' | 'disconnected'
  ) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');
    try {
      const { error } = await client
        .from('service_connections')
        .update({ status, last_sync: new Date().toISOString() })
        .eq('id', serviceId);

      if (error) throw error;
    } catch (err) {
      console.error('Error updating service status:', err);
      throw err;
    }
  };

  const removeService = async (serviceId: string) => {
    const client = supabase;
    if (!client) throw new Error('Cloud backend not configured');
    try {
      const { error } = await client
        .from('service_connections')
        .delete()
        .eq('id', serviceId);
      if (error) throw error;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error('Error removing service:', err);
      throw err;
    }
  };

  return {
    services,
    isLoading,
    error,
    connectService,
    disconnectService,
    updateServiceStatus,
    removeService,
  };
}
