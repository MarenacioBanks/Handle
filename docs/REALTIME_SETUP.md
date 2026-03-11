# Mission Control Real-Time Setup Guide

This guide will help you set up the live, scalable tactical network with real-time communication and global connectivity.

## Prerequisites

1. A Supabase project (create one at [supabase.com](https://supabase.com))
2. Supabase URL and Anon Key

## Step 1: Connect Supabase to Your Project

Ask the user interface to update your environment variables with:

```
EXPO_PUBLIC_SUPABASE_URL=your-project-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Step 2: Set Up Database Schema

1. Go to your Supabase project dashboard
2. Navigate to the **SQL Editor** tab
3. Create a new query
4. Copy and paste the contents of `supabase-setup.sql`
5. Run the query

This will create:
- User profiles table with persona settings
- Real-time messages table
- Posts table for The Handle Stream
- Calls table for VoIP/video tracking
- Routing rules table for Smart Routing
- All necessary indexes and Row Level Security policies
- Real-time subscriptions

## Step 3: Enable Realtime

1. Go to **Database** → **Replication** in your Supabase dashboard
2. Enable replication for the following tables:
   - `messages`
   - `posts`
   - `calls`
   - `profiles`

## Step 4: Set Up Authentication

1. Go to **Authentication** → **Providers**
2. Enable Email provider
3. (Optional) Enable Google and Apple OAuth for social login
4. Configure your site URL and redirect URLs

## Features Now Available

### 1. Real-Time Tactical Stream (WebSockets)
- Live messaging with delivery/read status
- Typing indicators
- Synchronized global feed
- Real-time presence detection (Available, Ghost, In-Mission)

### 2. Global VoIP & Video Network
- WebRTC-based voice and video calls
- Encryption handshake animation
- Call quality monitoring
- In-call tactical actions (file sharing, text pings)

### 3. Cloud Infrastructure
- Secure authentication with unique @Handles
- Cloud persona sync
- Server-side routing logic
- Message persistence

### 4. Live Visuals
- Network pulse indicator (shows connection health)
- Transmission status indicators
- Active call indicators
- Tactical boot-up sequence

## Usage

### Initialize Real-Time Messaging

```typescript
import { realtimeService } from '@/lib/realtime';

// Initialize messaging
await realtimeService.initializeMessaging(
  userId,
  (message) => {
    // Handle incoming message
    console.log('New message:', message);
  }
);

// Send a message
await realtimeService.sendMessage(
  toUserId,
  toHandle,
  'Hello from Mission Control!',
  'text'
);
```

### Initialize Presence Tracking

```typescript
// Track online status
await realtimeService.initializePresence(
  userId,
  '@yourhandle',
  'available',
  (states) => {
    // Handle presence changes
    console.log('Online users:', states);
  }
);

// Update your status
await realtimeService.updatePresence('in-mission');
```

### Initialize VoIP Calls

```typescript
import { webrtcService } from '@/lib/webrtc';

// Start a call
const localStream = await webrtcService.startCall(
  toUserId,
  toHandle,
  'video',
  (state) => {
    console.log('Call state:', state);
  }
);

// Toggle mute/video
webrtcService.toggleMute(true);
webrtcService.toggleVideo(false);

// End call
await webrtcService.endCall((state) => {
  console.log('Call ended');
});
```

### Monitor Network Status

```typescript
import { useNetworkStatus } from '@/lib/network-status';

function MyComponent() {
  const networkMetrics = useNetworkStatus();

  return (
    <View>
      <Text>Latency: {networkMetrics.latency}ms</Text>
      <Text>Quality: {networkMetrics.quality}</Text>
      <Text>Status: {networkMetrics.connectionState}</Text>
    </View>
  );
}
```

## Components

### Network Pulse Indicator

Shows real-time network health with animated pulse:

```tsx
import { NetworkPulseIndicator } from '@/components/network/NetworkPulseIndicator';

<NetworkPulseIndicator showLabel={true} size="medium" />
```

### Encryption Handshake

Cinematic encryption verification animation:

```tsx
import { EncryptionHandshake } from '@/components/network/EncryptionHandshake';

<EncryptionHandshake
  visible={isConnecting}
  onComplete={() => console.log('Secured')}
  participantHandle="@alice"
/>
```

### Typing Indicator

Live typing detection:

```tsx
import { TypingIndicator } from '@/components/chat/TypingIndicator';

<TypingIndicator handle="@bob" visible={isTyping} />
```

### Message Status

Shows message delivery status:

```tsx
import { MessageStatusIndicator } from '@/components/chat/MessageStatusIndicator';

<MessageStatusIndicator
  status="delivered"
  timestamp={new Date()}
/>
```

## WebRTC Notes

For production deployment, you'll need to:

1. Install `react-native-webrtc` package
2. Configure TURN servers for NAT traversal
3. Implement proper media stream handling
4. Add audio/video permissions

Current implementation uses web APIs as a foundation. For React Native production:

```bash
npm install react-native-webrtc
```

Update imports in `lib/webrtc.ts` to use `react-native-webrtc` instead of web APIs.

## AI Signal Optimization

The system uses Newell AI to monitor call quality and automatically adjust:

```typescript
const metrics = await webrtcService.getCallQualityMetrics();
// Returns: { packetLoss, jitter, rtt, bandwidth }

// Use Newell AI to optimize based on metrics
if (metrics.packetLoss > 5) {
  // Reduce video quality
  // Or suggest voice-only mode
}
```

## Security

All communications are:
- End-to-end encrypted (WebRTC DTLS)
- Authenticated via Supabase Auth
- Protected by Row Level Security
- Monitored for quality and integrity

## Troubleshooting

### Messages not appearing in real-time

1. Check that Realtime is enabled for the `messages` table
2. Verify your RLS policies allow the user to view messages
3. Check browser console for WebSocket connection errors

### Presence not updating

1. Ensure the presence channel is subscribed
2. Check that you're tracking presence after subscription
3. Verify no firewall is blocking WebSocket connections

### Calls not connecting

1. Ensure both users have camera/microphone permissions
2. Check that signaling channel is active
3. For production, configure TURN servers for NAT traversal

## Next Steps

1. Customize persona rules in Smart Routing
2. Configure AI-powered priority feed
3. Set up mission files and media vault
4. Enable push notifications for incoming calls

For more details, see the Newell AI documentation and Supabase Realtime guides.
