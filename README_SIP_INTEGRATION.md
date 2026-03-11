# 📞 SIP/VOIP Integration for Handle

## What's New?

Handle now supports **SIP-based VOIP calls** using open source technologies! Make calls to SIP addresses, phone numbers (via PSTN gateway), and integrate with existing VoIP infrastructure.

### Technology Stack

- ✅ **SIP.js** (v0.21.2) - JavaScript SIP library for signaling
- ✅ **WebRTC Native APIs** - Media handling (audio/video)
- ✅ **Asterisk** - Open source PBX server backend
- ✅ **React Native** - Cross-platform mobile support

---

## Quick Start

### For Users

1. **Configure SIP Settings**
   ```
   Settings → SIP/VOIP Configuration
   ```

2. **Enter Your Credentials**
   - WebSocket URL: `wss://your-asterisk-server.com:8089/ws`
   - Domain: `your-asterisk-server.com`
   - Username: Your extension number
   - Password: Your SIP password

3. **Save & Connect**
   - Status will show "REGISTERED" when successful

4. **Make a Call**
   - Enter SIP address: `user@domain.com` or extension number
   - Tap call button
   - Enjoy HD voice/video calls!

### For Developers/Admins

See detailed guides:
- **[Quick Start Guide](./docs/SIP_QUICK_START.md)** - Get up and running in 5 minutes
- **[Complete Integration Guide](./docs/SIP_ASTERISK_INTEGRATION.md)** - Full documentation

---

## Features

### ✅ Available Now

- **SIP Registration** - Connect to Asterisk PBX servers
- **Outgoing Calls** - Call any SIP address or extension
- **Incoming Calls** - Receive calls from SIP network
- **HD Audio** - Opus codec for crystal clear voice
- **Video Calls** - Full video support with WebRTC
- **Call Controls**:
  - Answer/Reject
  - Hold/Resume
  - Mute/Unmute
  - Video On/Off
  - Hangup
- **Smart Routing** - Automatic SIP vs WebRTC selection
- **Fallback** - Graceful degradation to WebRTC if SIP unavailable
- **Credential Storage** - Secure credential management
- **Auto-Reconnect** - Automatic re-registration

### 🚀 Coming Soon

- Call Transfer (blind/attended)
- Conference Calling (3-way+)
- DTMF Support (touch tones)
- Call Recording
- Voicemail Integration
- Presence/BLF
- Call Statistics & Quality Monitoring

---

## Architecture

```
┌──────────────────┐
│  Handle Client   │
│  (React Native)  │
└────────┬─────────┘
         │
         │ SIP.js (WebSocket)
         │
┌────────▼─────────┐        ┌──────────────┐
│    Asterisk      │◄──────►│   SIP/PSTN   │
│   PBX Server     │  SIP   │   Network    │
└──────────────────┘        └──────────────┘
         │
         │ WebRTC Media
         │
┌────────▼─────────┐
│  Remote Parties  │
└──────────────────┘
```

---

## File Structure

```
handle/
├── lib/
│   ├── sip-client.ts            # SIP client implementation
│   ├── sip-webrtc-bridge.ts     # SIP-WebRTC bridge
│   └── config.ts                # Updated with SIP config
├── hooks/
│   └── useSIPClient.ts          # React hook for SIP
├── components/
│   └── SIPSettingsModal.tsx     # UI for SIP configuration
├── app/
│   └── sip-settings.tsx         # SIP settings screen
├── docs/
│   ├── SIP_ASTERISK_INTEGRATION.md  # Complete guide
│   └── SIP_QUICK_START.md           # Quick start
└── .env.example                  # Updated with SIP vars
```

---

## Installation

### 1. Dependencies

Already installed! The integration includes:
```json
{
  "sip.js": "^0.21.2"
}
```

### 2. Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
# SIP/VOIP Configuration (Asterisk)
EXPO_PUBLIC_SIP_WEBSOCKET_URL=wss://your-asterisk-server.com:8089/ws
EXPO_PUBLIC_SIP_DOMAIN=your-asterisk-server.com
EXPO_PUBLIC_SIP_STUN_SERVERS=stun:stun.l.google.com:19302

# Optional: TURN servers for NAT traversal
EXPO_PUBLIC_SIP_TURN_SERVERS=turn:your-server.com:3478
EXPO_PUBLIC_SIP_TURN_USERNAME=username
EXPO_PUBLIC_SIP_TURN_PASSWORD=password
```

### 3. Asterisk Server Setup

See [SIP_QUICK_START.md](./docs/SIP_QUICK_START.md) for:
- Docker setup (fastest)
- Ubuntu/Debian install
- FreePBX GUI option

---

## Usage Examples

### Basic Call

```typescript
import { useSIPClient } from '@/hooks/useSIPClient';

function CallButton() {
  const { makeCall, isRegistered } = useSIPClient();

  const handleCall = async () => {
    if (!isRegistered) {
      alert('Not registered with SIP server');
      return;
    }

    try {
      await makeCall('1001@example.com', false); // Voice only
    } catch (error) {
      console.error('Call failed:', error);
    }
  };

  return <Button onPress={handleCall} title="Call" />;
}
```

### Video Call

```typescript
const { makeCall } = useSIPClient();

// Make video call
await makeCall('1001@example.com', true); // Video enabled
```

### Answer Incoming Call

```typescript
const { answerCall, incomingCall } = useSIPClient();

if (incomingCall) {
  await answerCall(true); // Answer with video
}
```

### Smart Routing (SIP or WebRTC)

```typescript
import { sipWebRTCBridge } from '@/lib/sip-webrtc-bridge';

// Automatically uses SIP for SIP addresses, WebRTC for Handle users
await sipWebRTCBridge.smartCall('user@domain.com', false);
```

---

## Configuration Status

Check if SIP is configured:

```typescript
import { getConfigStatus } from '@/lib/config';

const status = getConfigStatus();
console.log('SIP Configured:', status.sipConfigured);
console.log('Available Features:', status.availableFeatures);
```

---

## Testing

### 1. Local Test with Docker

```bash
# Start Asterisk with Docker
docker run -d \
  --name asterisk-test \
  -p 8088:8088 \
  -p 10000-10100:10000-10100/udp \
  asterisk/asterisk:20
```

### 2. Configure Handle

```env
EXPO_PUBLIC_SIP_WEBSOCKET_URL=ws://localhost:8088/ws
EXPO_PUBLIC_SIP_DOMAIN=localhost
```

### 3. Create Test Users

See [SIP_QUICK_START.md](./docs/SIP_QUICK_START.md) for adding users.

---

## Troubleshooting

### Registration Fails

1. Check WebSocket URL is correct
2. Verify Asterisk is running: `sudo systemctl status asterisk`
3. Check firewall allows port 8088/8089
4. Review logs: `sudo tail -f /var/log/asterisk/messages`

### No Audio

1. Check RTP ports open: 10000-20000/udp
2. Verify STUN server is reachable
3. Check codec compatibility (use Opus)
4. Enable debug logging in SIP client

### Connection Issues

1. Test WebSocket: `wscat -c ws://your-server:8088/ws`
2. Check SSL certificate if using wss://
3. Verify credentials are correct

See [SIP_ASTERISK_INTEGRATION.md](./docs/SIP_ASTERISK_INTEGRATION.md) for detailed troubleshooting.

---

## Security

### Production Recommendations

- ✅ Use **WSS** (secure WebSocket) - `wss://` not `ws://`
- ✅ Valid SSL certificate (Let's Encrypt)
- ✅ Strong SIP passwords (20+ characters)
- ✅ Firewall rules (only expose necessary ports)
- ✅ Enable SRTP (media encryption)
- ✅ Implement rate limiting
- ✅ Install fail2ban for brute force protection
- ✅ Regular security updates

---

## Performance

### Network Requirements

- **Voice:** ~40-100 kbps
- **Video (720p):** ~1-2 Mbps
- **Latency:** <150ms recommended

### Recommended Codecs

- **Audio:** Opus (best quality/bandwidth)
- **Video:** VP8, H.264

---

## API Reference

### SIP Client

```typescript
import { sipClient, SIPConfig } from '@/lib/sip-client';

// Initialize
await sipClient.initialize(config: SIPConfig, callbacks?);

// Make call
const callId = await sipClient.makeCall(targetUri: string, hasVideo: boolean);

// Answer
await sipClient.answerCall(callId: string, hasVideo: boolean);

// Hangup
await sipClient.hangup(callId: string);

// Hold/Resume
await sipClient.hold(callId: string);
await sipClient.unhold(callId: string);

// Mute/Video
await sipClient.toggleMute(callId: string, muted: boolean);
await sipClient.toggleVideo(callId: string, enabled: boolean);

// Disconnect
await sipClient.disconnect();
```

### React Hook

```typescript
import { useSIPClient } from '@/hooks/useSIPClient';

const {
  // State
  registrationState,    // 'unregistered' | 'registering' | 'registered' | 'failed'
  isRegistered,         // boolean
  activeCallId,         // string | null
  callState,           // 'idle' | 'calling' | 'ringing' | 'active' | 'holding' | 'ended'
  incomingCall,        // { callId, callerInfo } | null
  localStream,         // MediaStream | null
  remoteStream,        // MediaStream | null
  isMuted,             // boolean
  isVideoEnabled,      // boolean
  isOnHold,           // boolean
  error,              // string | null

  // Actions
  initialize,
  makeCall,
  answerCall,
  rejectCall,
  hangup,
  hold,
  unhold,
  toggleMute,
  toggleVideo,
  disconnect,
} = useSIPClient();
```

---

## Contributing

We welcome contributions! Areas for improvement:

- [ ] Call transfer implementation
- [ ] Conference calling
- [ ] DTMF support
- [ ] Call recording
- [ ] Enhanced error handling
- [ ] More codec options
- [ ] Better NAT traversal

---

## License

This integration uses:
- **SIP.js** - ISC License
- **Asterisk** - GPLv2
- **Handle** - [Your License]

---

## Resources

- **[Quick Start Guide](./docs/SIP_QUICK_START.md)** - 5-minute setup
- **[Complete Integration Guide](./docs/SIP_ASTERISK_INTEGRATION.md)** - Full documentation
- **[Asterisk Docs](https://docs.asterisk.org/)** - Official Asterisk documentation
- **[SIP.js API](https://sipjs.com/)** - SIP.js library reference
- **[WebRTC Docs](https://webrtc.org/)** - WebRTC standards

---

## Support

For help:
1. Check troubleshooting sections in docs
2. Review Asterisk logs
3. Enable debug logging in SIP client
4. Open GitHub issue with logs

---

**Ready to make your first SIP call? Check out the [Quick Start Guide](./docs/SIP_QUICK_START.md)!** 📞✨
