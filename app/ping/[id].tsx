import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Animated,
  ScrollView,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState, useRef, useEffect } from 'react';
import * as Haptics from 'expo-haptics';

const QUICK_STATUSES = [
  { icon: 'flash', text: 'Quick sync?', emoji: '⚡' },
  { icon: 'cafe', text: 'Coffee break?', emoji: '☕' },
  { icon: 'call', text: 'Call me', emoji: '📞' },
  { icon: 'help-circle', text: 'Need help?', emoji: '🆘' },
  { icon: 'checkmark-circle', text: 'Ready!', emoji: '✅' },
  { icon: 'time', text: 'Running late', emoji: '⏰' },
];

export default function PingScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const [customStatus, setCustomStatus] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [isPinging, setIsPinging] = useState(false);

  const isNewPing = id === 'new';
  void isNewPing;

  useEffect(() => {
    // Continuous pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  const sendPing = async () => {
    const statusToSend = customStatus || selectedStatus;
    if (!statusToSend) return;

    setIsPinging(true);

    // Heavy haptic feedback
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Simulate sending
    setTimeout(async () => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsPinging(false);
      safeBack();
    }, 1500);
  };

  const selectQuickStatus = (status: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedStatus(status);
    setCustomStatus('');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="close" size={28} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Send Ping</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Ping Animation */}
        <View style={styles.pingContainer}>
          <Animated.View
            style={[styles.pingPulse, { transform: [{ scale: pulseAnim }] }]}
          />
          <Animated.View
            style={[
              styles.pingPulse2,
              {
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.15],
                  outputRange: [0.3, 0],
                }),
              },
            ]}
          />
          <View style={styles.pingIcon}>
            <Ionicons name="notifications" size={64} color={Colors.primary} />
          </View>
        </View>

        <Text style={styles.subtitle}>Send a quick alert to</Text>
        <Text style={styles.handleText}>@SarahJ</Text>

        {/* Quick Status Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>QUICK STATUS</Text>
          <View style={styles.statusGrid}>
            {QUICK_STATUSES.map((status, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.statusButton,
                  selectedStatus === status.text && styles.statusButtonActive,
                ]}
                onPress={() => selectQuickStatus(status.text)}
              >
                <Text style={styles.statusEmoji}>{status.emoji}</Text>
                <Text
                  style={[
                    styles.statusText,
                    selectedStatus === status.text && styles.statusTextActive,
                  ]}
                >
                  {status.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Custom Message */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CUSTOM MESSAGE</Text>
          <TextInput
            style={styles.customInput}
            placeholder="Add a custom status (optional)"
            placeholderTextColor={Colors.textMuted}
            value={customStatus}
            onChangeText={(text) => {
              setCustomStatus(text);
              if (text) setSelectedStatus('');
            }}
            maxLength={50}
          />
          <Text style={styles.characterCount}>{customStatus.length}/50</Text>
        </View>

        {/* Send Button */}
        <TouchableOpacity
          style={[
            styles.sendButton,
            (!selectedStatus && !customStatus) || isPinging
              ? styles.sendButtonDisabled
              : {},
          ]}
          onPress={sendPing}
          disabled={(!selectedStatus && !customStatus) || isPinging}
        >
          {isPinging ? (
            <View style={styles.sendingContainer}>
              <Ionicons name="radio-button-on" size={24} color={Colors.background} />
              <Text style={styles.sendButtonText}>Sending Ping...</Text>
            </View>
          ) : (
            <>
              <Ionicons name="send" size={24} color={Colors.background} />
              <Text style={styles.sendButtonText}>Send Ping</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.helpText}>
          Pings send a vibration alert with your status message
        </Text>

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
    width: 28,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  content: {
    flex: 1,
  },
  pingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    position: 'relative',
  },
  pingPulse: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.primary,
    opacity: 0.2,
  },
  pingPulse2: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: Colors.primary,
  },
  pingIcon: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  handleText: {
    ...Typography.h2,
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  section: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.border,
    minWidth: '47%',
  },
  statusButtonActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceLight,
  },
  statusEmoji: {
    fontSize: 20,
    marginRight: Spacing.sm,
  },
  statusText: {
    ...Typography.bodySmall,
    color: Colors.text,
  },
  statusTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  customInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    ...Typography.body,
    borderWidth: 2,
    borderColor: Colors.border,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  characterCount: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'right',
    marginTop: Spacing.xs,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    marginHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  sendButtonDisabled: {
    backgroundColor: Colors.surfaceLight,
    shadowOpacity: 0,
  },
  sendingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sendButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
    marginLeft: Spacing.sm,
  },
  helpText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
});
