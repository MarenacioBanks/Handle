import { View } from 'react-native';
import { Redirect } from 'expo-router';

// This is a placeholder for the tab - actual ping functionality is in /ping/[id]
export default function PingTab() {
  return <Redirect href="/(tabs)" />;
}
