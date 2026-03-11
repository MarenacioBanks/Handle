import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { HandleInput } from '@/components/HandleInput';
import { useUser } from '@/hooks/useUser';
import { handleRegistry } from '@/lib/handle-registry';
import { supabase } from '@/lib/supabase';

export default function ProfileSetup() {
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const [handle, setHandle] = useState('');
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isHandleValid, setIsHandleValid] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const saveProfile = async () => {
    if (!user || !isHandleValid || !name.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setIsSaving(true);
    try {
      // Register handle
      const handleResult = await handleRegistry.registerHandle(user.id, handle);
      if (!handleResult.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        alert(handleResult.error || 'Failed to register handle');
        return;
      }

      // Update profile
      if (supabase) {
        const { error } = await supabase
          .from('users')
          .update({
            full_name: name.trim(),
            bio: bio.trim() || null,
            email: email.trim() || null,
            phone: phone.trim() || null,
          })
          .eq('id', user.id);

        if (error) {
          console.error('Error updating profile:', error);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      safeBack();
    } catch (error) {
      console.error('Error saving profile:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()}>
          <Ionicons name="close" size={28} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile Setup</Text>
        <TouchableOpacity onPress={saveProfile} disabled={isSaving || !isHandleValid || !name.trim()}>
          <Text style={[styles.saveButton, (isSaving || !isHandleValid || !name.trim()) && styles.saveButtonDisabled]}>
            {isSaving ? 'Saving...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Avatar Upload */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={48} color={Colors.primary} />
            </View>
            <TouchableOpacity style={styles.editAvatarButton}>
              <Ionicons name="camera" size={20} color={Colors.background} />
            </TouchableOpacity>
          </View>
          <Text style={styles.avatarLabel}>Upload Photo</Text>
        </View>

        {/* Handle */}
        <View style={styles.section}>
          <Text style={styles.label}>
            Handle <Text style={styles.required}>*</Text>
          </Text>
          <HandleInput
            value={handle}
            onChangeText={setHandle}
            onValidationChange={setIsHandleValid}
            autoFocus={false}
          />
        </View>

        {/* Name */}
        <View style={styles.section}>
          <Text style={styles.label}>
            Display Name <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={styles.inputField}
            placeholder="Your Name"
            placeholderTextColor={Colors.textMuted}
            value={name}
            onChangeText={setName}
          />
        </View>

        {/* Bio */}
        <View style={styles.section}>
          <Text style={styles.label}>Bio</Text>
          <TextInput
            style={[styles.inputField, styles.bioInput]}
            placeholder="Tell us about yourself..."
            placeholderTextColor={Colors.textMuted}
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={160}
          />
          <Text style={styles.characterCount}>{bio.length}/160</Text>
        </View>

        {/* Contact Information */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>LINKED CONTACTS</Text>
          <Text style={styles.sectionSubtitle}>
            Connect your contact methods for seamless communication
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Email</Text>
          <View style={styles.contactInput}>
            <Ionicons name="mail" size={20} color={Colors.primary} />
            <TextInput
              style={styles.input}
              placeholder="your.email@example.com"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Phone</Text>
          <View style={styles.contactInput}>
            <Ionicons name="call" size={20} color={Colors.primary} />
            <TextInput
              style={styles.input}
              placeholder="+1 (555) 123-4567"
              placeholderTextColor={Colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Privacy Settings */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Profile Visibility</Text>
              <Text style={styles.settingDescription}>Who can see your profile</Text>
            </View>
            <Text style={styles.settingValue}>Everyone</Text>
            <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Active Status</Text>
              <Text style={styles.settingDescription}>Show when you&apos;re online</Text>
            </View>
            <View style={styles.toggle}>
              <View style={styles.toggleActive} />
            </View>
          </TouchableOpacity>
        </View>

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
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  saveButton: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '700',
  },
  saveButtonDisabled: {
    color: Colors.textMuted,
    opacity: 0.5,
  },
  content: {
    flex: 1,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primary,
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLabel: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: Spacing.xs,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  label: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: Spacing.sm,
    fontWeight: '600',
  },
  required: {
    color: Colors.error,
  },
  handleInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.primary,
    paddingHorizontal: Spacing.md,
  },
  handlePrefix: {
    ...Typography.h3,
    color: Colors.primary,
    marginRight: Spacing.xs,
  },
  inputField: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    ...Typography.body,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  bioInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  contactInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  input: {
    flex: 1,
    height: 48,
    color: Colors.text,
    ...Typography.body,
  },
  hint: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  characterCount: {
    ...Typography.caption,
    color: Colors.textMuted,
    textAlign: 'right',
    marginTop: Spacing.xs,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: 2,
  },
  settingDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  settingValue: {
    ...Typography.bodySmall,
    color: Colors.primary,
    marginRight: Spacing.sm,
  },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'flex-end',
    marginRight: Spacing.sm,
  },
  toggleActive: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.background,
  },
});
