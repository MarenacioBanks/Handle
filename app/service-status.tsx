import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState } from 'react';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { StatusIndicator } from '@/components/StatusIndicator';
import { useUser } from '@/hooks/useUser';
import { useServiceConnections } from '@/hooks/useServiceConnections';
import { Database } from '@/lib/database.types';

type ServiceConnection = Database['public']['Tables']['service_connections']['Row'];

function getServiceIcon(service: ServiceConnection): string {
  const name = service.service_name?.toLowerCase() ?? '';
  if (name === 'gmail') return 'mail';
  if (name === 'outlook') return 'mail-outline';
  if (name.includes('imap')) return 'server-outline';
  if (name.includes('twitter') || name.includes('x')) return 'logo-twitter';
  if (name.includes('instagram')) return 'logo-instagram';
  if (name.includes('linkedin')) return 'logo-linkedin';
  if (name.includes('facebook')) return 'logo-facebook';
  return 'link';
}

function getDisplayType(service: ServiceConnection): string {
  if (service.service_type === 'email') return 'Email';
  if (service.service_type === 'social') return 'Social';
  return service.service_type ?? 'Service';
}

function formatLastSync(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} minute${mins !== 1 ? 's' : ''} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

export default function ServiceStatusCenter() {
  const insets = useSafeAreaInsets();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { user } = useUser();
  const { services, disconnectService, updateServiceStatus } = useServiceConnections(
    user?.id ?? ''
  );

  const getActiveCount = () => services.filter((s) => s.status === 'active').length;
  const getNeedsReauthCount = () => services.filter((s) => s.status === 'needs_reauth').length;

  const handleRefresh = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsRefreshing(true);
    // Realtime channel keeps services in sync automatically; just show brief spinner
    setTimeout(() => {
      setIsRefreshing(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 500);
  };

  const handleConnect = (_service: ServiceConnection) => {
    router.push('/connected-accounts');
  };

  const handleDisconnect = (service: ServiceConnection) => {
    disconnectService(service.id).catch(() => {
      Alert.alert('Error', `Could not disconnect ${service.service_name}.`);
    });
  };

  const handleReconnect = (service: ServiceConnection) => {
    updateServiceStatus(service.id, 'active').catch(() => {
      Alert.alert('Error', `Could not reconnect ${service.service_name}.`);
    });
  };

  const handleServiceAction = (service: ServiceConnection) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (service.status === 'needs_reauth') {
      Alert.alert(
        'Re-authenticate',
        `Reconnect your ${service.service_name} account to restore full functionality.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reconnect', onPress: () => handleReconnect(service) },
        ]
      );
    } else if (service.status === 'disconnected') {
      Alert.alert(
        'Connect Service',
        `Connect your ${service.service_name} account to enable integration.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Connect', onPress: () => handleConnect(service) },
        ]
      );
    } else {
      Alert.alert(
        'Service Active',
        `${service.service_name} is connected and syncing normally.`,
        [
          { text: 'Disconnect', style: 'destructive', onPress: () => handleDisconnect(service) },
          { text: 'OK' },
        ]
      );
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            safeBack();
          }}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Service Status</Text>
        <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {/* Status Overview */}
        <BlurView intensity={20} tint="dark" style={styles.overviewCard}>
          <View style={styles.overviewHeader}>
            <Ionicons name="pulse" size={32} color={Colors.primary} />
            <Text style={styles.overviewTitle}>System Health</Text>
          </View>

          <View style={styles.overviewStats}>
            <View style={styles.overviewStat}>
              <Text style={styles.overviewValue}>{getActiveCount()}</Text>
              <Text style={styles.overviewLabel}>Active</Text>
              <StatusIndicator status="active" showLabel={false} size="small" />
            </View>

            <View style={styles.overviewDivider} />

            <View style={styles.overviewStat}>
              <Text style={styles.overviewValue}>{getNeedsReauthCount()}</Text>
              <Text style={styles.overviewLabel}>Need Attention</Text>
              <StatusIndicator status="needs_reauth" showLabel={false} size="small" />
            </View>

            <View style={styles.overviewDivider} />

            <View style={styles.overviewStat}>
              <Text style={styles.overviewValue}>{services.length}</Text>
              <Text style={styles.overviewLabel}>Total</Text>
            </View>
          </View>
        </BlurView>

        {/* Services List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CONNECTED SERVICES</Text>

          {services.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="link-outline" size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No services connected yet.</Text>
            </View>
          ) : (
            services.map((service) => (
              <TouchableOpacity
                key={service.id}
                style={styles.serviceCard}
                onPress={() => handleServiceAction(service)}
              >
                <BlurView intensity={20} tint="dark" style={styles.serviceCardInner}>
                  {/* Service Icon */}
                  <View
                    style={[
                      styles.serviceIcon,
                      service.status === 'active' && styles.serviceIconActive,
                      service.status === 'needs_reauth' && styles.serviceIconWarning,
                    ]}
                  >
                    <Ionicons
                      name={getServiceIcon(service) as any}
                      size={24}
                      color={
                        service.status === 'active'
                          ? Colors.primary
                          : service.status === 'needs_reauth'
                          ? Colors.warning
                          : Colors.textMuted
                      }
                    />
                  </View>

                  {/* Service Info */}
                  <View style={styles.serviceInfo}>
                    <View style={styles.serviceHeader}>
                      <Text style={styles.serviceName}>{service.service_name}</Text>
                      <Text style={styles.serviceType}>{getDisplayType(service)}</Text>
                    </View>
                    <Text style={styles.serviceIdentifier}>{service.service_identifier}</Text>
                    <View style={styles.serviceSyncInfo}>
                      <Ionicons name="time-outline" size={12} color={Colors.textMuted} />
                      <Text style={styles.serviceSyncText}>
                        Last sync: {formatLastSync(service.last_sync)}
                      </Text>
                    </View>
                  </View>

                  {/* Status Indicator */}
                  <View style={styles.serviceStatus}>
                    <StatusIndicator
                      status={(service.status as 'active' | 'needs_reauth' | 'disconnected') ?? 'disconnected'}
                      showLabel={false}
                      size="medium"
                    />
                  </View>

                  {/* Action Arrow */}
                  <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
                </BlurView>
              </TouchableOpacity>
            ))
          )}

          {/* Add Service Button */}
          <TouchableOpacity
            style={styles.addServiceButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/connected-accounts');
            }}
          >
            <Ionicons name="add-circle" size={24} color={Colors.primary} />
            <Text style={styles.addServiceText}>Add New Service</Text>
          </TouchableOpacity>
        </View>

        {/* Status Legend */}
        <BlurView intensity={20} tint="dark" style={styles.legendCard}>
          <Text style={styles.legendTitle}>Status Legend</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <StatusIndicator status="active" showLabel={false} size="small" />
              <Text style={styles.legendText}>Active & Syncing</Text>
            </View>
            <View style={styles.legendItem}>
              <StatusIndicator status="needs_reauth" showLabel={false} size="small" />
              <Text style={styles.legendText}>Needs Re-authentication</Text>
            </View>
            <View style={styles.legendItem}>
              <StatusIndicator status="disconnected" showLabel={false} size="small" />
              <Text style={styles.legendText}>Disconnected</Text>
            </View>
          </View>
        </BlurView>

        <View style={{ height: Spacing.xxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  refreshButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  overviewCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    overflow: 'hidden',
    marginBottom: Spacing.xl,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  overviewTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  overviewStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  overviewStat: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  overviewValue: {
    ...Typography.h1,
    color: Colors.text,
  },
  overviewLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  overviewDivider: {
    width: 1,
    height: 60,
    backgroundColor: Colors.border,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
  },
  serviceCard: {
    marginBottom: Spacing.md,
  },
  serviceCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    gap: Spacing.md,
  },
  serviceIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceIconActive: {
    backgroundColor: Colors.primary + '20',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  serviceIconWarning: {
    backgroundColor: Colors.warning + '20',
    borderWidth: 2,
    borderColor: Colors.warning,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: 2,
  },
  serviceName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  serviceType: {
    ...Typography.caption,
    color: Colors.textMuted,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  serviceIdentifier: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  serviceSyncInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  serviceSyncText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  serviceStatus: {
    marginRight: Spacing.sm,
  },
  addServiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    gap: Spacing.sm,
  },
  addServiceText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  legendCard: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  legendTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: Spacing.md,
  },
  legendItems: {
    gap: Spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  legendText: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
});
