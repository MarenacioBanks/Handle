import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/theme';
import { toDialerRoute } from '@/lib/routes';
import * as Haptics from 'expo-haptics';
import { DynamicDataStreams } from '@/components/tactical/DynamicDataStreams';
import { ConnectionStatusBanner } from '@/components/network/ConnectionStatusBanner';

function PingButton() {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/ping/new');
  };

  return (
    <TouchableOpacity onPress={handlePress} style={styles.pingButton}>
      <View style={styles.pingButtonInner}>
        <Ionicons name="notifications" size={28} color={Colors.background} />
      </View>
    </TouchableOpacity>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <DynamicDataStreams />
      <ConnectionStatusBanner />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.border,
            borderTopWidth: 1,
            paddingBottom: insets.bottom,
            height: 80 + insets.bottom,
          },
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarShowLabel: true,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            marginTop: -4,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="chats"
          options={{
            title: 'Chats',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbubbles" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="ping"
          options={{
            title: '',
            tabBarIcon: () => <PingButton />,
            tabBarButton: (props) => (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <PingButton />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="dialer"
          options={{
            title: 'Dialer',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="keypad" size={size} color={color} />
            ),
            tabBarButton: (props) => {
              const { delayLongPress, ...rest } = props as any;
              return (
                <TouchableOpacity
                  {...rest}
                  delayLongPress={delayLongPress ?? undefined}
                  onLongPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    router.push(toDialerRoute('voice'));
                  }}
                />
              );
            },
          }}
        />
        <Tabs.Screen
          name="calls"
          options={{
            title: 'Calls',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="call" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="feed"
          options={{
            title: 'Feed',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="grid" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person" size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  pingButton: {
    position: 'absolute',
    top: -20,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  pingButtonInner: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
