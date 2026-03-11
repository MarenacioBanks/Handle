# SIP/VOIP Integration with Asterisk - Complete Guide

## Overview

Handle now supports **SIP-based VOIP calls** using open source technologies:
- **SIP.js** - JavaScript SIP library for signaling
- **WebRTC native APIs** - For media handling (audio/video)
- **Asterisk** - Open source PBX server for SIP infrastructure

This integration allows Handle to:
- Make calls to SIP addresses (e.g., `user@domain.com` or phone numbers via PSTN gateway)
- Receive incoming SIP calls
- Integrate with existing Asterisk/VoIP infrastructure
- Fallback to peer-to-peer WebRTC for Handle-to-Handle calls

---

## Architecture

### Call Flow

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Handle    │  SIP.js │   Asterisk   │  SIP    │   Remote    │
│   Client    │◄───────►│   Server     │◄───────►│   Party     │
│             │ WebSocket│              │         │             │
└─────────────┘         └──────────────┘         └─────────────┘
      │                        │
      │   WebRTC Media         │
      └────────────────────────┘
```

### Components

1. **SIP Client** (`lib/sip-client.ts`)
   - Handles SIP registration, invitations, and signaling
   - Manages session state and media streams
   - Integrates with Asterisk via WebSocket

2. **SIP-WebRTC Bridge** (`lib/sip-webrtc-bridge.ts`)
   - Provides unified interface for both SIP and WebRTC calls
   - Smart routing based on URI format
   - Automatic fallback mechanisms

3. **React Hooks** (`hooks/useSIPClient.ts`)
   - React integration with state management
   - Easy-to-use API for UI components
   - Automatic reconnection handling

4. **UI Components** (`components/SIPSettingsModal.tsx`)
   - User-friendly SIP configuration interface
   - Registration status monitoring
   - Credential management

---

## Asterisk Server Setup

### Prerequisites

- Asterisk 18+ (recommended for WebRTC support)
- SSL certificate (for secure WebSocket - wss://)
- Public IP or proper NAT configuration

### 1. Install Asterisk

#### Ubuntu/Debian:
```bash
sudo apt update
sudo apt install asterisk
```

#### CentOS/RHEL:
```bash
sudo yum install asterisk
```

#### From Source (for latest version):
```bash
cd /usr/src
wget http://downloads.asterisk.org/pub/telephony/asterisk/asterisk-20-current.tar.gz
tar -xvzf asterisk-20-current.tar.gz
cd asterisk-20.*/
./configure
make
sudo make install
```

### 2. Configure Asterisk for WebRTC

#### Enable WebSocket Transport

Edit `/etc/asterisk/http.conf`:
```ini
[general]
enabled=yes
bindaddr=0.0.0.0
bindport=8088
tlsenable=yes
tlsbindaddr=0.0.0.0:8089
tlscertfile=/etc/asterisk/keys/asterisk.pem
tlsprivatekey=/etc/asterisk/keys/asterisk.key
```

#### Configure SIP (PJSIP)

Edit `/etc/asterisk/pjsip.conf`:
```ini
[transport-wss]
type=transport
protocol=wss
bind=0.0.0.0:8089

[transport-ws]
type=transport
protocol=ws
bind=0.0.0.0:8088

; Template for WebRTC endpoints
[webrtc_template](!)
type=endpoint
context=from-internal
transport=transport-wss
allow=!all,opus,ulaw,alaw
webrtc=yes
ice_support=yes
media_encryption=dtls
dtls_auto_generate_cert=yes
dtls_verify=fingerprint
dtls_setup=actpass

; Define a user (example: extension 1000)
[1000](webrtc_template)
auth=auth1000
aors=1000

[auth1000]
type=auth
auth_type=userpass
username=1000
password=SecurePassword123

[1000]
type=aor
max_contacts=5
remove_existing=yes
```

#### Configure Dialplan

Edit `/etc/asterisk/extensions.conf`:
```ini
[from-internal]
exten => _1XXX,1,Dial(PJSIP/${EXTEN})
exten => _1XXX,n,Hangup()

; Example: Echo test
exten => 600,1,Answer()
exten => 600,n,Playback(demo-echotest)
exten => 600,n,Echo()
exten => 600,n,Hangup()

; Example: Music on hold
exten => 601,1,Answer()
exten => 601,n,MusicOnHold()
```

### 3. SSL Certificate Setup

For production, use Let's Encrypt:
```bash
sudo apt install certbot
sudo certbot certonly --standalone -d your-asterisk-server.com
```

Link certificates to Asterisk:
```bash
cd /etc/asterisk/keys
sudo cat /etc/letsencrypt/live/your-asterisk-server.com/fullchain.pem \
     /etc/letsencrypt/live/your-asterisk-server.com/privkey.pem \
     > asterisk.pem
sudo cp /etc/letsencrypt/live/your-asterisk-server.com/privkey.pem asterisk.key
```

### 4. Firewall Configuration

```bash
# WebSocket (WS/WSS)
sudo ufw allow 8088/tcp
sudo ufw allow 8089/tcp

# RTP Media (WebRTC)
sudo ufw allow 10000:20000/udp

# SIP (if using standard SIP as well)
sudo ufw allow 5060/udp
sudo ufw allow 5061/tcp
```

### 5. Start Asterisk

```bash
sudo systemctl start asterisk
sudo systemctl enable asterisk

# Check status
sudo asterisk -rvvv
```

Verify WebSocket is running:
```
*CLI> http show status
```

---

## Handle App Configuration

### 1. Environment Variables

Add to your `.env` file:
```env
# SIP/VOIP Configuration (Asterisk)
EXPO_PUBLIC_SIP_WEBSOCKET_URL=wss://your-asterisk-server.com:8089/ws
EXPO_PUBLIC_SIP_DOMAIN=your-asterisk-server.com
EXPO_PUBLIC_SIP_STUN_SERVERS=stun:stun.l.google.com:19302
```

### 2. User Credentials

Users configure their SIP credentials in the app via the SIP Settings Modal:
- WebSocket URL: `wss://your-asterisk-server.com:8089/ws`
- Domain: `your-asterisk-server.com`
- Username: `1000` (their extension)
- Password: `SecurePassword123`

### 3. Making Calls

#### Using React Hook:
```typescript
import { useSIPClient } from '@/hooks/useSIPClient';

function MyCallComponent() {
  const { makeCall, isRegistered, callState } = useSIPClient();

  const handleCall = async () => {
    if (!isRegistered) {
      alert('Not registered with SIP server');
      return;
    }

    try {
      const callId = await makeCall('1001', false); // Call extension 1001, voice only
      console.log('Call started:', callId);
    } catch (error) {
      console.error('Failed to make call:', error);
    }
  };

  return (
    <TouchableOpacity onPress={handleCall}>
      <Text>Call Extension 1001</Text>
    </TouchableOpacity>
  );
}
```

#### Using Bridge for Smart Routing:
```typescript
import { sipWebRTCBridge } from '@/lib/sip-webrtc-bridge';

// Automatically routes to SIP or WebRTC based on URI format
const callId = await sipWebRTCBridge.smartCall('1001@your-domain.com', false);
```

---

## Features

### ✅ Implemented

- [x] SIP registration with Asterisk
- [x] Outgoing calls to SIP addresses
- [x] Incoming call handling
- [x] Call answer/reject
- [x] Call hangup
- [x] Audio mute/unmute
- [x] Video enable/disable
- [x] Call hold/resume
- [x] Media stream management
- [x] Registration state monitoring
- [x] Credential persistence
- [x] Auto-reconnection
- [x] SIP-WebRTC bridge for unified calling
- [x] Smart routing (SIP vs WebRTC)

### 🚧 Future Enhancements

- [ ] Call transfer (attended/blind)
- [ ] Conference calling (3-way+)
- [ ] DTMF support (touch tones)
- [ ] Call recording
- [ ] Voicemail integration
- [ ] Presence/BLF (Busy Lamp Field)
- [ ] Call statistics and quality monitoring
- [ ] Multiple SIP accounts
- [ ] PSTN gateway integration (Twilio, etc.)

---

## Advanced Configuration

### PSTN Gateway (Call Regular Phone Numbers)

#### Using Twilio with Asterisk:

Edit `/etc/asterisk/pjsip.conf`:
```ini
[twilio]
type=registration
transport=transport-udp
outbound_auth=twilio_auth
server_uri=sip:your-domain.pstn.twilio.com
client_uri=sip:+15551234567@your-domain.pstn.twilio.com
retry_interval=60

[twilio_auth]
type=auth
auth_type=userpass
username=your-twilio-username
password=your-twilio-password

[twilio_endpoint]
type=endpoint
context=from-twilio
transport=transport-udp
outbound_auth=twilio_auth
aors=twilio
allow=!all,ulaw,alaw

[twilio]
type=aor
contact=sip:your-domain.pstn.twilio.com

[twilio]
type=identify
endpoint=twilio_endpoint
match=54.172.60.0/23
```

Edit `/etc/asterisk/extensions.conf`:
```ini
[from-internal]
; Dial out to PSTN via Twilio
exten => _1NXXNXXXXXX,1,Dial(PJSIP/${EXTEN}@twilio)
exten => _1NXXNXXXXXX,n,Hangup()

[from-twilio]
; Incoming calls from PSTN
exten => _X.,1,Dial(PJSIP/1000)
exten => _X.,n,Hangup()
```

### TURN Server Configuration (for NAT traversal)

If you need TURN (not just STUN), set up coturn:

```bash
sudo apt install coturn
```

Edit `/etc/turnserver.conf`:
```ini
listening-port=3478
tls-listening-port=5349
realm=your-asterisk-server.com
server-name=your-asterisk-server.com
fingerprint
lt-cred-mech
user=turnuser:turnpassword
```

Update Handle `.env`:
```env
EXPO_PUBLIC_SIP_TURN_SERVERS=turn:your-asterisk-server.com:3478
EXPO_PUBLIC_SIP_TURN_USERNAME=turnuser
EXPO_PUBLIC_SIP_TURN_PASSWORD=turnpassword
```

---

## Troubleshooting

### 1. Registration Fails

**Check Asterisk logs:**
```bash
sudo tail -f /var/log/asterisk/messages
```

**Common issues:**
- Wrong WebSocket URL (check wss:// vs ws://)
- Firewall blocking ports
- SSL certificate issues
- Wrong credentials

### 2. No Audio

**Check:**
- ICE candidates are being exchanged
- RTP ports (10000-20000) are open
- STUN/TURN servers are reachable
- Codec compatibility (use opus for WebRTC)

**Asterisk CLI:**
```
*CLI> pjsip show endpoints
*CLI> pjsip show channels
```

### 3. WebSocket Connection Issues

**Verify WebSocket is accessible:**
```bash
# Test with wscat
npm install -g wscat
wscat -c wss://your-asterisk-server.com:8089/ws
```

### 4. Browser Console Errors

Enable debug logging in Handle:
```typescript
// In lib/sip-client.ts, change:
logLevel: 'debug', // instead of 'warn'
```

---

## Security Best Practices

1. **Use WSS (Secure WebSocket)**
   - Always use wss:// in production
   - Implement SSL/TLS certificates

2. **Strong Passwords**
   - Use complex SIP passwords
   - Rotate credentials regularly

3. **Firewall Rules**
   - Only expose necessary ports
   - Use fail2ban for brute force protection

4. **SRTP (Secure RTP)**
   - Enable media encryption in Asterisk
   - Already configured in `webrtc=yes` template

5. **Rate Limiting**
   - Limit registration attempts
   - Throttle call attempts

---

## Performance Optimization

### Codec Selection

For best quality and bandwidth efficiency:
- **Audio:** Opus (wideband, 16kHz)
- **Fallback:** G.722, PCMU (ulaw), PCMA (alaw)

### Network Requirements

- **Voice calls:** ~40-100 kbps
- **Video calls (720p):** ~1-2 Mbps
- **Latency:** <150ms recommended

### Asterisk Tuning

Edit `/etc/asterisk/rtp.conf`:
```ini
[general]
rtpstart=10000
rtpend=20000
icesupport=yes
stunaddr=stun.l.google.com:19302
```

---

## Testing

### 1. Echo Test (Extension 600)

Call `600` to test audio loopback.

### 2. Music on Hold (Extension 601)

Call `601` to test continuous audio stream.

### 3. Extension-to-Extension

Set up multiple users (1000, 1001, etc.) and test calls between them.

### 4. Call Quality

Use Asterisk CLI:
```
*CLI> core show channels verbose
*CLI> pjsip qualify 1000
```

---

## API Reference

### SIP Client

```typescript
import { sipClient } from '@/lib/sip-client';

// Initialize
await sipClient.initialize(config, callbacks);

// Make call
const callId = await sipClient.makeCall('1001@domain.com', hasVideo);

// Answer call
await sipClient.answerCall(callId, hasVideo);

// Hang up
await sipClient.hangup(callId);

// Hold/Unhold
await sipClient.hold(callId);
await sipClient.unhold(callId);

// Mute
await sipClient.toggleMute(callId, true);
```

### React Hook

```typescript
import { useSIPClient } from '@/hooks/useSIPClient';

const {
  registrationState,
  isRegistered,
  activeCallId,
  callState,
  incomingCall,
  localStream,
  remoteStream,
  makeCall,
  answerCall,
  rejectCall,
  hangup,
  hold,
  unhold,
  toggleMute,
  toggleVideo,
} = useSIPClient();
```

---

## License & Credits

- **SIP.js:** ISC License
- **Asterisk:** GPLv2
- **Handle:** [Your License]

Built with ❤️ using open source technologies.

---

## Support

For issues or questions:
1. Check Asterisk logs: `sudo tail -f /var/log/asterisk/messages`
2. Check browser console in Handle app
3. Review this documentation
4. Open an issue on GitHub

---

**Last Updated:** 2026-02-10
