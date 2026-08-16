import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeBack } from '@/lib/routes';
import { useState } from 'react';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { useUser } from '@/hooks/useUser';
import { useServiceConnections } from '@/hooks/useServiceConnections';
import { Database } from '@/lib/database.types';

type ServiceConnection = Database['public']['Tables']['service_connections']['Row'];

// ─── ServiceCard ─────────────────────────────────────────────────────────────

interface ServiceCardProps {
  service: ServiceConnection;
  onRemove: (id: string) => void;
}

function ServiceCard({ service, onRemove }: ServiceCardProps) {
  const statusColor =
    service.status === 'active'
      ? Colors.success
      : service.status === 'needs_reauth'
      ? Colors.warning
      : Colors.textMuted;

  const statusLabel =
    service.status === 'active'
      ? 'Active'
      : service.status === 'needs_reauth'
      ? 'Needs reauth'
      : 'Disconnected';

  const iconName: string =
    service.service_name === 'Gmail'
      ? 'mail'
      : service.service_name === 'Outlook'
      ? 'mail-outline'
      : service.service_name === 'Custom IMAP'
      ? 'server-outline'
      : service.service_name === 'Twitter' || service.service_name === 'Twitter/X'
      ? 'logo-twitter'
      : service.service_name === 'Instagram'
      ? 'logo-instagram'
      : service.service_name === 'LinkedIn'
      ? 'logo-linkedin'
      : service.service_name === 'Facebook'
      ? 'logo-facebook'
      : 'link';

  const handleRemove = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Remove Account',
      `Remove ${service.service_name} (${service.service_identifier})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => onRemove(service.id),
        },
      ]
    );
  };

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.iconWrap}>
        <Ionicons name={iconName as any} size={22} color={Colors.primary} />
      </View>
      <View style={cardStyles.info}>
        <Text style={cardStyles.name}>{service.service_name}</Text>
        <Text style={cardStyles.identifier}>{service.service_identifier}</Text>
      </View>
      <View style={[cardStyles.badge, { backgroundColor: statusColor + '22' }]}>
        <View style={[cardStyles.dot, { backgroundColor: statusColor }]} />
        <Text style={[cardStyles.badgeText, { color: statusColor }]}>{statusLabel}</Text>
      </View>
      <TouchableOpacity onPress={handleRemove} style={cardStyles.removeBtn} hitSlop={8}>
        <Ionicons name="trash-outline" size={18} color={Colors.error} />
      </TouchableOpacity>
    </View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
  },
  name: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  identifier: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    ...Typography.caption,
    fontWeight: '600',
    fontSize: 11,
  },
  removeBtn: {
    padding: 4,
  },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

type ServiceType = 'email' | 'social_media';

type ActiveModal =
  | 'phone'
  | 'add-email'
  | 'imap-form'
  | 'oauth-manual-email'
  | 'add-social'
  | 'social-manual'
  | null;

export default function ConnectedAccounts() {
  const insets = useSafeAreaInsets();
  const { user, isLoading: userLoading, updateUser } = useUser();
  const { services, isLoading: servicesLoading, connectService, removeService } =
    useServiceConnections(user?.id ?? '');

  // ── Modal state ──
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  // ── Phone form ──
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneSaving, setPhoneSaving] = useState(false);

  // ── IMAP form ──
  const [imapHost, setImapHost] = useState('');
  const [imapPort, setImapPort] = useState('993');
  const [imapUser, setImapUser] = useState('');
  const [imapPass, setImapPass] = useState('');
  const [imapSaving, setImapSaving] = useState(false);

  // ── OAuth / manual fallback ──
  const [pendingOAuthService, setPendingOAuthService] = useState('');
  const [manualIdentifier, setManualIdentifier] = useState('');
  const [manualSaving, setManualSaving] = useState(false);
  const [manualType, setManualType] = useState<ServiceType>('email');

  const emailServices = services.filter((s) => s.service_type === 'email');
  const socialServices = services.filter((s) => s.service_type === 'social_media');

  // ── OAuth helper ──────────────────────────────────────────────────────────
  const connectOAuth = async (
    serviceType: ServiceType,
    serviceName: string,
    serviceId: string
  ) => {
    if (!user?.id) {
      Alert.alert('Not signed in', 'Please sign in to link accounts.');
      return;
    }

    const redirectUri = encodeURIComponent('handle://oauth/callback');
    const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/oauth-connect?service=${serviceId}&user_id=${user.id}&redirect_uri=${redirectUri}`;

    try {
      const result = await WebBrowser.openAuthSessionAsync(url, 'handle://oauth/callback');

      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(result.url);
        const identifier =
          (parsed.queryParams?.identifier as string) ??
          (parsed.queryParams?.email as string) ??
          null;

        if (identifier) {
          await connectService(serviceType, serviceName, identifier);
          setActiveModal(null);
          return;
        }
      }
    } catch (_) {
      // fall through to manual
    }

    // Fall back: show manual entry
    Alert.alert(
      'OAuth backend not yet configured',
      'Enter your address manually.',
      [{ text: 'OK' }]
    );
    setPendingOAuthService(serviceName);
    setManualIdentifier('');
    setManualType(serviceType);
    setActiveModal(serviceType === 'email' ? 'oauth-manual-email' : 'social-manual');
  };

  // ── Phone save ────────────────────────────────────────────────────────────
  const handleSavePhone = async () => {
    if (!phoneInput.trim()) return;
    setPhoneSaving(true);
    try {
      await updateUser({ phone: phoneInput.trim() });
      setActiveModal(null);
      setPhoneInput('');
    } catch (err) {
      Alert.alert('Error', 'Could not save phone number. Please try again.');
    } finally {
      setPhoneSaving(false);
    }
  };

  // ── IMAP save ─────────────────────────────────────────────────────────────
  const handleSaveImap = async () => {
    if (!imapUser.trim()) {
      Alert.alert('Missing field', 'Please enter a username.');
      return;
    }
    setImapSaving(true);
    try {
      await connectService('email', 'Custom IMAP', imapUser.trim());
      setActiveModal(null);
      setImapHost('');
      setImapPort('993');
      setImapUser('');
      setImapPass('');
    } catch (err) {
      Alert.alert('Error', 'Could not add IMAP account. Please try again.');
    } finally {
      setImapSaving(false);
    }
  };

  // ── Manual identifier save ────────────────────────────────────────────────
  const handleSaveManual = async () => {
    if (!manualIdentifier.trim()) return;
    setManualSaving(true);
    try {
      await connectService(manualType, pendingOAuthService, manualIdentifier.trim());
      setActiveModal(null);
      setManualIdentifier('');
      setPendingOAuthService('');
    } catch (err) {
      Alert.alert('Error', 'Could not link account. Please try again.');
    } finally {
      setManualSaving(false);
    }
  };

  if (userLoading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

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
        <Text style={styles.title}>Connected Accounts</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Intro card */}
        <View style={styles.introCard}>
          <Ionicons name="link" size={24} color={Colors.primary} />
          <View style={styles.introText}>
            <Text style={styles.introTitle}>Your @{user?.handle ?? 'handle'} hub</Text>
            <Text style={styles.introBody}>
              All linked services route through your handle, so people can reach you no matter
              which platform you prefer.
            </Text>
          </View>
        </View>

        {/* ── PHONE ── */}
        <Text style={styles.sectionLabel}>PHONE</Text>
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <View style={styles.iconWrap}>
              <Ionicons name="call" size={20} color={Colors.primary} />
            </View>
            <View style={styles.cardInfo}>
              {user?.phone ? (
                <>
                  <Text style={styles.cardTitle}>{user.phone}</Text>
                  <View style={styles.inlineRow}>
                    <View style={[styles.dot, { backgroundColor: Colors.success }]} />
                    <Text style={[styles.cardSub, { color: Colors.success }]}>Linked</Text>
                  </View>
                </>
              ) : (
                <Text style={styles.cardTitle}>Not linked</Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                setPhoneInput(user?.phone ?? '');
                setActiveModal('phone');
              }}
            >
              <Text style={styles.actionBtnText}>{user?.phone ? 'Edit' : 'Link Phone'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── EMAIL ── */}
        <Text style={styles.sectionLabel}>EMAIL</Text>

        {servicesLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginBottom: Spacing.md }} />
        ) : (
          emailServices.map((s) => (
            <ServiceCard key={s.id} service={s} onRemove={removeService} />
          ))
        )}

        <TouchableOpacity
          style={styles.dashedBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveModal('add-email');
          }}
        >
          <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
          <Text style={styles.dashedBtnText}>Link Email Account</Text>
        </TouchableOpacity>

        {/* ── SOCIAL MEDIA ── */}
        <Text style={styles.sectionLabel}>SOCIAL MEDIA</Text>

        {servicesLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginBottom: Spacing.md }} />
        ) : (
          socialServices.map((s) => (
            <ServiceCard key={s.id} service={s} onRemove={removeService} />
          ))
        )}

        <TouchableOpacity
          style={styles.dashedBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setActiveModal('add-social');
          }}
        >
          <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
          <Text style={styles.dashedBtnText}>Link Social Account</Text>
        </TouchableOpacity>

        <View style={{ height: Spacing.xxl }} />
      </ScrollView>

      {/* ── Phone Modal ─────────────────────────────────────────────────── */}
      <Modal visible={activeModal === 'phone'} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Link Phone Number</Text>
            <Text style={styles.sheetSub}>Enter your phone number including country code.</Text>
            <TextInput
              style={styles.input}
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="+1 555 010 0000"
              placeholderTextColor={Colors.textMuted}
              keyboardType="phone-pad"
              autoFocus
            />
            <TouchableOpacity
              style={[styles.saveBtn, phoneSaving && styles.saveBtnDisabled]}
              onPress={handleSavePhone}
              disabled={phoneSaving}
            >
              {phoneSaving ? (
                <ActivityIndicator color={Colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Add Email Modal ─────────────────────────────────────────────── */}
      <Modal visible={activeModal === 'add-email'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add Email Account</Text>
            <Text style={styles.sheetSub}>Choose your email provider.</Text>

            {(['Gmail', 'Outlook'] as const).map((provider) => (
              <TouchableOpacity
                key={provider}
                style={styles.providerRow}
                onPress={() => connectOAuth('email', provider, provider.toLowerCase())}
              >
                <Ionicons
                  name={provider === 'Gmail' ? 'mail' : 'mail-outline'}
                  size={22}
                  color={Colors.primary}
                />
                <Text style={styles.providerText}>{provider}</Text>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.providerRow}
              onPress={() => setActiveModal('imap-form')}
            >
              <Ionicons name="server-outline" size={22} color={Colors.primary} />
              <Text style={styles.providerText}>Custom IMAP</Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── IMAP Form Modal ─────────────────────────────────────────────── */}
      <Modal visible={activeModal === 'imap-form'} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Custom IMAP</Text>
            <Text style={styles.sheetSub}>
              Credentials are stored securely server-side and never shared.
            </Text>

            <Text style={styles.inputLabel}>Server (host)</Text>
            <TextInput
              style={styles.input}
              value={imapHost}
              onChangeText={setImapHost}
              placeholder="imap.example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              keyboardType="url"
            />
            <Text style={styles.inputLabel}>Port</Text>
            <TextInput
              style={styles.input}
              value={imapPort}
              onChangeText={setImapPort}
              placeholder="993"
              placeholderTextColor={Colors.textMuted}
              keyboardType="number-pad"
            />
            <Text style={styles.inputLabel}>Username</Text>
            <TextInput
              style={styles.input}
              value={imapUser}
              onChangeText={setImapUser}
              placeholder="you@example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.input}
              value={imapPass}
              onChangeText={setImapPass}
              placeholder="••••••••"
              placeholderTextColor={Colors.textMuted}
              secureTextEntry
            />

            <TouchableOpacity
              style={[styles.saveBtn, imapSaving && styles.saveBtnDisabled]}
              onPress={handleSaveImap}
              disabled={imapSaving}
            >
              {imapSaving ? (
                <ActivityIndicator color={Colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>Connect</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setActiveModal('add-email')}
            >
              <Text style={styles.cancelBtnText}>Back</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── OAuth Manual Email Fallback ─────────────────────────────────── */}
      <Modal visible={activeModal === 'oauth-manual-email'} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{pendingOAuthService}</Text>
            <Text style={styles.sheetSub}>Enter your email address.</Text>
            <TextInput
              style={styles.input}
              value={manualIdentifier}
              onChangeText={setManualIdentifier}
              placeholder="you@example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              autoFocus
            />
            <TouchableOpacity
              style={[styles.saveBtn, manualSaving && styles.saveBtnDisabled]}
              onPress={handleSaveManual}
              disabled={manualSaving}
            >
              {manualSaving ? (
                <ActivityIndicator color={Colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setActiveModal('add-email')}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Add Social Modal ────────────────────────────────────────────── */}
      <Modal visible={activeModal === 'add-social'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add Social Account</Text>
            <Text style={styles.sheetSub}>Choose a platform to link.</Text>

            {(
              [
                { name: 'Twitter/X', id: 'twitter', icon: 'logo-twitter' },
                { name: 'Instagram', id: 'instagram', icon: 'logo-instagram' },
                { name: 'LinkedIn', id: 'linkedin', icon: 'logo-linkedin' },
                { name: 'Facebook', id: 'facebook', icon: 'logo-facebook' },
              ] as const
            ).map((platform) => (
              <TouchableOpacity
                key={platform.id}
                style={styles.providerRow}
                onPress={() => connectOAuth('social_media', platform.name, platform.id)}
              >
                <Ionicons name={platform.icon} size={22} color={Colors.primary} />
                <Text style={styles.providerText}>{platform.name}</Text>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.cancelBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Social Manual Fallback ──────────────────────────────────────── */}
      <Modal visible={activeModal === 'social-manual'} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{pendingOAuthService}</Text>
            <Text style={styles.sheetSub}>Enter your username (e.g. @handle).</Text>
            <TextInput
              style={styles.input}
              value={manualIdentifier}
              onChangeText={setManualIdentifier}
              placeholder="@username"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              autoFocus
            />
            <TouchableOpacity
              style={[styles.saveBtn, manualSaving && styles.saveBtnDisabled]}
              onPress={handleSaveManual}
              disabled={manualSaving}
            >
              {manualSaving ? (
                <ActivityIndicator color={Colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setActiveModal('add-social')}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  introCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.primary + '15',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    padding: Spacing.md,
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  introText: {
    flex: 1,
  },
  introTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  introBody: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  sectionLabel: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
    marginTop: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  cardSub: {
    ...Typography.caption,
    marginTop: 2,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  actionBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  actionBtnText: {
    ...Typography.caption,
    color: Colors.background,
    fontWeight: '700',
  },
  dashedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  dashedBtnText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  // ── Modal / Sheet ──
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  sheetSub: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '600',
    marginBottom: 4,
    marginTop: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    ...Typography.body,
    marginBottom: Spacing.sm,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '700',
  },
  cancelBtn: {
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  cancelBtnText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  providerText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
    fontWeight: '500',
  },
});
