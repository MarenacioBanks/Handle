/**
 * SIP Settings Modal Component
 * 
 * Allows users to configure their SIP/VOIP credentials for Asterisk integration
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { theme } from '@/constants/theme';
import { useSIPClient } from '@/hooks/useSIPClient';
import { SIPConfig, loadSIPCredentials, saveSIPCredentials, clearSIPCredentials } from '@/lib/sip-client';

interface SIPSettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function SIPSettingsModal({ visible, onClose }: SIPSettingsModalProps) {
  const { initialize, registrationState, disconnect } = useSIPClient();
  const [loading, setLoading] = useState(false);
  const [loadingConfig, setLoadingConfig] = useState(true);
  
  // Form state
  const [websocketUrl, setWebsocketUrl] = useState('');
  const [domain, setDomain] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [stunServers, setStunServers] = useState('stun:stun.l.google.com:19302');
  const [turnUrl, setTurnUrl] = useState('');
  const [turnUsername, setTurnUsername] = useState('');
  const [turnCredential, setTurnCredential] = useState('');

  // Load saved configuration
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const savedConfig = await loadSIPCredentials();
        if (savedConfig) {
          setWebsocketUrl(savedConfig.websocketUrl);
          setDomain(savedConfig.domain);
          setUsername(savedConfig.username);
          setPassword(savedConfig.password);
          setDisplayName(savedConfig.displayName || '');
          setStunServers(savedConfig.stunServers?.join(',') || 'stun:stun.l.google.com:19302');
          const firstTurn = savedConfig.turnServers?.[0];
          if (firstTurn) {
            setTurnUrl(firstTurn.urls);
            setTurnUsername(firstTurn.username);
            setTurnCredential(firstTurn.credential);
          }
        } else {
          // Load from environment variables
          const envWsUrl = process.env.EXPO_PUBLIC_SIP_WEBSOCKET_URL;
          const envDomain = process.env.EXPO_PUBLIC_SIP_DOMAIN;
          const envStun = process.env.EXPO_PUBLIC_SIP_STUN_SERVERS;
          const envTurnUrl = process.env.EXPO_PUBLIC_SIP_TURN_URL;
          const envTurnUsername = process.env.EXPO_PUBLIC_SIP_TURN_USERNAME;
          const envTurnCredential = process.env.EXPO_PUBLIC_SIP_TURN_CREDENTIAL;
          
          if (envWsUrl) setWebsocketUrl(envWsUrl);
          if (envDomain) setDomain(envDomain);
          if (envStun) setStunServers(envStun);
          if (envTurnUrl) setTurnUrl(envTurnUrl);
          if (envTurnUsername) setTurnUsername(envTurnUsername);
          if (envTurnCredential) setTurnCredential(envTurnCredential);
        }
      } catch (error) {
        console.error('[SIPSettings] Failed to load config:', error);
      } finally {
        setLoadingConfig(false);
      }
    };

    if (visible) {
      loadConfig();
    }
  }, [visible]);

  const handleSave = async () => {
    // Validate inputs
    if (!websocketUrl || !domain || !username || !password) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      const turnServers =
        turnUrl && turnUsername && turnCredential
          ? [{ urls: turnUrl.trim(), username: turnUsername.trim(), credential: turnCredential }]
          : undefined;

      const config: SIPConfig = {
        websocketUrl,
        domain,
        username,
        password,
        displayName: displayName || username,
        stunServers: stunServers.split(',').map((s) => s.trim()).filter(Boolean),
        turnServers,
      };

      // Save configuration
      await saveSIPCredentials(config);

      // Initialize SIP client
      await initialize(config);

      Alert.alert('Success', 'SIP configuration saved and client initialized');
      onClose();
    } catch (error) {
      console.error('[SIPSettings] Failed to save:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to initialize SIP client');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await disconnect();
      await clearSIPCredentials();
      Alert.alert('Disconnected', 'SIP client disconnected and credentials cleared');
    } catch (error) {
      console.error('[SIPSettings] Failed to disconnect:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to disconnect SIP client');
    } finally {
      setLoading(false);
    }
  };

  const getRegistrationStatusColor = () => {
    switch (registrationState) {
      case 'registered':
        return theme.colors.success;
      case 'registering':
        return theme.colors.warning;
      case 'failed':
        return theme.colors.danger;
      default:
        return theme.colors.textSecondary;
    }
  };

  if (loadingConfig) {
    return (
      <Modal visible={visible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView style={styles.scrollView}>
            <Text style={styles.title}>SIP/VOIP Configuration</Text>
            <Text style={styles.subtitle}>Connect to your Asterisk server</Text>

            {/* Registration Status */}
            <View style={styles.statusContainer}>
              <Text style={styles.label}>Status:</Text>
              <Text style={[styles.statusText, { color: getRegistrationStatusColor() }]}>
                {registrationState.toUpperCase()}
              </Text>
            </View>

            {/* WebSocket URL */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>WebSocket URL *</Text>
              <TextInput
                style={styles.input}
                value={websocketUrl}
                onChangeText={setWebsocketUrl}
                placeholder="wss://your-asterisk-server.com:8089/ws"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>
                Your Asterisk WebSocket endpoint (usually port 8088 or 8089)
              </Text>
            </View>

            {/* Domain */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>SIP Domain *</Text>
              <TextInput
                style={styles.input}
                value={domain}
                onChangeText={setDomain}
                placeholder="your-asterisk-server.com"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>Your Asterisk server domain or IP</Text>
            </View>

            {/* Username */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>SIP Username *</Text>
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="1000"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>Your SIP extension number</Text>
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>SIP Password *</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={theme.colors.textSecondary}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Display Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Display Name</Text>
              <TextInput
                style={styles.input}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your Name"
                placeholderTextColor={theme.colors.textSecondary}
              />
              <Text style={styles.hint}>Optional - shown to called parties</Text>
            </View>

            {/* STUN Servers */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>STUN Servers</Text>
              <TextInput
                style={styles.input}
                value={stunServers}
                onChangeText={setStunServers}
                placeholder="stun:stun.l.google.com:19302"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>Comma-separated list for NAT traversal</Text>
            </View>

            {/* TURN Server (optional) */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>TURN URL (optional)</Text>
              <TextInput
                style={styles.input}
                value={turnUrl}
                onChangeText={setTurnUrl}
                placeholder="turn:turn.yourdomain.com:3478?transport=udp"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>Provide TURN for stricter NATs (recommended for cellular)</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>TURN Username</Text>
              <TextInput
                style={styles.input}
                value={turnUsername}
                onChangeText={setTurnUsername}
                placeholder="turn-user"
                placeholderTextColor={theme.colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>TURN Credential</Text>
              <TextInput
                style={styles.input}
                value={turnCredential}
                onChangeText={setTurnCredential}
                placeholder=""
                placeholderTextColor={theme.colors.textSecondary}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Buttons */}
            <View style={styles.buttonGroup}>
              <TouchableOpacity
                style={[styles.button, styles.saveButton]}
                onPress={handleSave}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <Text style={styles.buttonText}>Save & Connect</Text>
                )}
              </TouchableOpacity>

              {registrationState === 'registered' && (
                <TouchableOpacity
                  style={[styles.button, styles.disconnectButton]}
                  onPress={handleDisconnect}
                  disabled={loading}
                >
                  <Text style={styles.buttonText}>Disconnect</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={onClose}
                disabled={loading}
              >
                <Text style={[styles.buttonText, styles.cancelButtonText]}>Cancel</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.helpSection}>
              <Text style={styles.helpTitle}>Need Help?</Text>
              <Text style={styles.helpText}>
                • Ensure your Asterisk server has WebSocket support enabled{'\n'}
                • Check firewall settings allow WebSocket connections{'\n'}
                • Verify your SIP credentials in Asterisk configuration{'\n'}
                • Use wss:// for secure connections (recommended)
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.background,
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  scrollView: {
    width: '100%',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: 24,
    textAlign: 'center',
  },
  statusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  statusText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: theme.colors.text,
  },
  hint: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  buttonGroup: {
    marginTop: 24,
    gap: 12,
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
  },
  disconnectButton: {
    backgroundColor: theme.colors.danger,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.colors.white,
  },
  cancelButtonText: {
    color: theme.colors.text,
  },
  helpSection: {
    marginTop: 24,
    padding: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
  },
  helpTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: 8,
  },
  helpText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
});
