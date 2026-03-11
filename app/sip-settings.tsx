/**
 * SIP Settings Screen
 * 
 * Allows users to configure SIP/VOIP settings for Asterisk integration
 */

import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SIPSettingsModal } from '@/components/SIPSettingsModal';
import { theme } from '@/constants/theme';
import { safeBack } from '@/lib/routes';

export default function SIPSettingsScreen() {
  const [modalVisible, setModalVisible] = useState(true);

  const handleClose = () => {
    setModalVisible(false);
    setTimeout(() => safeBack('/(tabs)/profile'), 300);
  };

  return (
    <View style={styles.container}>
      <SIPSettingsModal 
        visible={modalVisible} 
        onClose={handleClose} 
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
});
