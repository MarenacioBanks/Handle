import React from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { useHandleValidation } from '@/hooks/useHandleValidation';

interface HandleInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onValidationChange?: (isValid: boolean) => void;
  autoFocus?: boolean;

  /** Optional onboarding reservation indicator */
  reservationState?: 'none' | 'reserving' | 'reserved';
}

export function HandleInput({
  value,
  onChangeText,
  onValidationChange,
  autoFocus,
  reservationState = 'none',
}: HandleInputProps) {
  const {
    handle,
    setHandle,
    validation,
    availability,
    isChecking,
    suggestions,
    selectSuggestion,
    isValid,
    networkError,
  } = useHandleValidation(value);

  // Sync with parent
  React.useEffect(() => {
    onChangeText(handle);
  }, [handle, onChangeText]);

  // Notify parent of validation changes
  React.useEffect(() => {
    onValidationChange?.(isValid);
  }, [isValid, onValidationChange]);

  const getStatusIcon = () => {
    if (isChecking) {
      return <ActivityIndicator size="small" color={Colors.primary as any} />;
    }
    if (!validation.isValid) {
      return <Ionicons name="close-circle" size={20} color={Colors.error} />;
    }
    if (networkError) {
      return <Ionicons name="cloud-offline-outline" size={20} color={Colors.warning} />;
    }
    if (availability?.available) {
      return <Ionicons name="checkmark-circle" size={20} color={Colors.success} />;
    }
    if (availability?.available === false) {
      return <Ionicons name="close-circle" size={20} color={Colors.error} />;
    }
    return null;
  };

  const getStatusMessage = () => {
    if (!handle) return null;
    if (!validation.isValid) {
      return <Text style={styles.errorText}>{validation.error}</Text>;
    }
    if (isChecking) {
      return <Text style={styles.checkingText}>Checking availability...</Text>;
    }
    if (networkError) {
      return (
        <Text style={styles.warningText}>
          Can't reach server — availability check skipped. Handle uniqueness will be verified on save.
        </Text>
      );
    }
    if (availability?.available) {
      return <Text style={styles.successText}>@{handle} is available!</Text>;
    }
    if (availability?.available === false) {
      return <Text style={styles.errorText}>@{handle} is not available</Text>;
    }
    return null;
  };

  const getReservationMessage = () => {
    if (reservationState === 'reserving') {
      return <Text style={styles.reservationText}>Holding this handle for you…</Text>;
    }
    if (reservationState === 'reserved') {
      return <Text style={[styles.reservationText, { color: Colors.success }]}>Held for you</Text>;
    }
    return null;
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <Text style={styles.prefix}>@</Text>
        <TextInput
          style={styles.input}
          value={handle}
          onChangeText={setHandle}
          placeholder="username"
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          autoFocus={autoFocus}
          maxLength={20}
        />
        <View style={styles.statusIcon}>{getStatusIcon()}</View>
      </View>

      <View style={styles.messageContainer}>
        {getStatusMessage()}
        {getReservationMessage()}
      </View>

      {suggestions.length > 0 && (
        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Suggestions:</Text>
          <View style={styles.suggestionsList}>
            {suggestions.map((suggestion) => (
              <TouchableOpacity
                key={suggestion}
                style={styles.suggestionChip}
                onPress={() => selectSuggestion(suggestion)}
              >
                <Text style={styles.suggestionText}>@{suggestion}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <Text style={styles.helperText}>
        3-20 characters: lowercase letters, numbers, and underscores only
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 56,
  },
  prefix: {
    ...Typography.h3,
    color: Colors.primary,
    marginRight: Spacing.xs,
    fontWeight: '600',
  },
  input: {
    ...Typography.body,
    flex: 1,
    color: Colors.text,
    paddingVertical: 0,
  },
  statusIcon: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageContainer: {
    minHeight: 24,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.error,
  },
  successText: {
    ...Typography.caption,
    color: Colors.success,
  },
  checkingText: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  warningText: {
    ...Typography.caption,
    color: Colors.warning,
  },
  reservationText: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: 2,
  },
  helperText: {
    ...Typography.caption,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  suggestionsContainer: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  suggestionsTitle: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  suggestionsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  suggestionChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.primary + '20',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  suggestionText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
});
