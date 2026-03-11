# SIP/VOIP Quick Start Guide

## 5-Minute Setup for Handle + Asterisk

### For Users (Connecting to Existing Asterisk Server)

1. **Get Your Credentials**
   - Ask your admin for:
     - WebSocket URL (e.g., `wss://pbx.company.com:8089/ws`)
     - SIP Domain (e.g., `pbx.company.com`)
     - Extension number (e.g., `1000`)
     - Password

2. **Configure Handle**
   - Open Handle app
   - Go to Settings → SIP/VOIP Configuration
   - Enter your credentials
   - Tap "Save & Connect"
   - Wait for status to show "REGISTERED"

3. **Make Your First Call**
   - In Handle, enter a SIP address like `1001@pbx.company.com`
   - Or just the extension number `1001` if calling same domain
   - Tap call button
   - Enjoy your call!

---

### For Admins (Setting Up Asterisk Server)

#### Option 1: Docker (Fastest)

```bash
# Pull official Asterisk Docker image
docker pull asterisk/asterisk:20

# Create config directory
mkdir -p ~/asterisk/config

# Create basic pjsip.conf
cat > ~/asterisk/config/pjsip.conf << 'EOF'
[transport-wss]
type=transport
protocol=wss
bind=0.0.0.0:8089

[webrtc_template](!)
type=endpoint
context=from-internal
transport=transport-wss
allow=!all,opus,ulaw
webrtc=yes
ice_support=yes
media_encryption=dtls
dtls_auto_generate_cert=yes

[1000](webrtc_template)
auth=auth1000
aors=1000

[auth1000]
type=auth
auth_type=userpass
username=1000
password=password123

[1000]
type=aor
max_contacts=5
EOF

# Create extensions.conf
cat > ~/asterisk/config/extensions.conf << 'EOF'
[from-internal]
exten => _1XXX,1,Dial(PJSIP/${EXTEN})
exten => _1XXX,n,Hangup()
EOF

# Run Asterisk
docker run -d \
  --name asterisk \
  -p 8089:8089 \
  -p 10000-10100:10000-10100/udp \
  -v ~/asterisk/config:/etc/asterisk \
  asterisk/asterisk:20
```

#### Option 2: Ubuntu/Debian Install

```bash
# Install Asterisk
sudo apt update
sudo apt install asterisk -y

# Enable WebSocket in http.conf
sudo tee /etc/asterisk/http.conf << 'EOF'
[general]
enabled=yes
bindaddr=0.0.0.0
bindport=8088
tlsenable=no  # Use 'yes' for production with SSL
EOF

# Configure SIP
sudo tee /etc/asterisk/pjsip.conf << 'EOF'
[transport-ws]
type=transport
protocol=ws
bind=0.0.0.0:8088

[webrtc_template](!)
type=endpoint
context=from-internal
transport=transport-ws
allow=!all,opus,ulaw
webrtc=yes
ice_support=yes

[1000](webrtc_template)
auth=auth1000
aors=1000

[auth1000]
type=auth
auth_type=userpass
username=1000
password=password123

[1000]
type=aor
max_contacts=5
EOF

# Configure dialplan
sudo tee /etc/asterisk/extensions.conf << 'EOF'
[from-internal]
exten => _1XXX,1,Dial(PJSIP/${EXTEN})
exten => _1XXX,n,Hangup()
EOF

# Restart Asterisk
sudo systemctl restart asterisk

# Open firewall
sudo ufw allow 8088/tcp
sudo ufw allow 10000:20000/udp
```

#### Option 3: Test with FreePBX (GUI)

```bash
# FreePBX has web UI for easier configuration
docker run -d \
  --name freepbx \
  -p 80:80 \
  -p 8089:8089 \
  -p 5060:5060/udp \
  -p 10000-10100:10000-10100/udp \
  tiredofit/freepbx

# Access at http://localhost
# Follow setup wizard
# Enable WebRTC in Settings → Asterisk SIP Settings
```

---

### Testing Your Setup

#### 1. Check Asterisk is Running

```bash
# Check process
ps aux | grep asterisk

# Connect to Asterisk CLI
sudo asterisk -rvvv

# In CLI, check WebSocket
*CLI> http show status
```

#### 2. Test WebSocket Connection

```bash
# Install wscat
npm install -g wscat

# Test connection (replace with your server)
wscat -c ws://localhost:8088/ws

# Should connect successfully
```

#### 3. Test from Handle

1. Open Handle app
2. Configure SIP settings:
   - WebSocket URL: `ws://your-server-ip:8088/ws`
   - Domain: `your-server-ip`
   - Username: `1000`
   - Password: `password123`
3. Save & Connect
4. Status should show "REGISTERED"

---

### Common Test Scenarios

#### Scenario 1: Two Users on Same Asterisk

**User A (Extension 1000):**
- Configure with extension `1000`, password `password123`

**User B (Extension 1001):**
- Add to `pjsip.conf`:
```ini
[1001](webrtc_template)
auth=auth1001
aors=1001

[auth1001]
type=auth
auth_type=userpass
username=1001
password=password456

[1001]
type=aor
max_contacts=5
```
- Restart Asterisk: `sudo systemctl restart asterisk`
- User B configures with extension `1001`, password `password456`

**Test Call:**
- User A calls `1001`
- User B receives call
- Answer and talk!

#### Scenario 2: Call Echo Test

Add to `extensions.conf`:
```ini
[from-internal]
exten => 600,1,Answer()
exten => 600,n,Playback(demo-echotest)
exten => 600,n,Echo()
exten => 600,n,Hangup()
```

Call `600` from Handle to test audio.

#### Scenario 3: Music on Hold

```ini
[from-internal]
exten => 601,1,Answer()
exten => 601,n,MusicOnHold()
```

Call `601` to test continuous audio stream.

---

### Troubleshooting

#### Problem: Can't Connect to Asterisk

**Solution:**
```bash
# Check Asterisk is running
sudo systemctl status asterisk

# Check WebSocket is enabled
sudo asterisk -rx "http show status"

# Check firewall
sudo ufw status

# Check logs
sudo tail -f /var/log/asterisk/messages
```

#### Problem: Registration Fails

**Solution:**
```bash
# In Asterisk CLI
*CLI> pjsip show endpoints

# Should show your endpoint
# If not, check pjsip.conf syntax

# Reload PJSIP
*CLI> module reload res_pjsip.so
```

#### Problem: No Audio

**Solution:**
- Check RTP ports are open: `10000-20000/udp`
- Verify codec compatibility: `opus` or `ulaw`
- Check STUN server is reachable
- Look for ICE errors in browser console

#### Problem: WebSocket Secure (WSS) Errors

For production with SSL:
```bash
# Install certbot
sudo apt install certbot

# Get certificate
sudo certbot certonly --standalone -d pbx.yourdomain.com

# Update http.conf
sudo nano /etc/asterisk/http.conf
# Add:
# tlsenable=yes
# tlsbindaddr=0.0.0.0:8089
# tlscertfile=/etc/letsencrypt/live/pbx.yourdomain.com/fullchain.pem
# tlsprivatekey=/etc/letsencrypt/live/pbx.yourdomain.com/privkey.pem

# Restart
sudo systemctl restart asterisk
```

---

### Production Checklist

Before going live:

- [ ] Use WSS (secure WebSocket) - `wss://`
- [ ] SSL certificate installed and valid
- [ ] Strong SIP passwords (not `password123`!)
- [ ] Firewall configured properly
- [ ] Fail2ban installed for brute force protection
- [ ] Regular backups of Asterisk config
- [ ] Monitoring/alerting set up
- [ ] TURN server for NAT traversal (if needed)
- [ ] Load testing completed
- [ ] Disaster recovery plan

---

### Next Steps

Once basic calling works:

1. **Add More Users**
   - Create additional extensions in `pjsip.conf`
   - Distribute credentials securely

2. **PSTN Integration**
   - Connect to Twilio, Vonage, or other SIP trunk
   - Enable calling to regular phone numbers
   - See [SIP_ASTERISK_INTEGRATION.md](./SIP_ASTERISK_INTEGRATION.md)

3. **Advanced Features**
   - Call transfer
   - Conference rooms
   - Voicemail
   - IVR (Interactive Voice Response)
   - Call queues

4. **Monitoring**
   - Set up Asterisk CDR (Call Detail Records)
   - Monitor call quality
   - Track usage statistics

---

### Resources

- **Asterisk Docs:** https://docs.asterisk.org/
- **SIP.js Docs:** https://sipjs.com/
- **WebRTC Docs:** https://webrtc.org/
- **Handle SIP Integration:** [SIP_ASTERISK_INTEGRATION.md](./SIP_ASTERISK_INTEGRATION.md)

---

### Example .env Configuration

```env
# Handle App Configuration
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# SIP/VOIP Configuration
EXPO_PUBLIC_SIP_WEBSOCKET_URL=wss://pbx.yourcompany.com:8089/ws
EXPO_PUBLIC_SIP_DOMAIN=pbx.yourcompany.com
EXPO_PUBLIC_SIP_STUN_SERVERS=stun:stun.l.google.com:19302

# Optional: TURN for NAT traversal
EXPO_PUBLIC_SIP_TURN_SERVERS=turn:turn.yourcompany.com:3478
EXPO_PUBLIC_SIP_TURN_USERNAME=turnuser
EXPO_PUBLIC_SIP_TURN_PASSWORD=turnpass
```

---

### Support

Need help?
1. Check logs: `sudo tail -f /var/log/asterisk/messages`
2. Enable debug: `*CLI> pjsip set logger on`
3. Review docs: [SIP_ASTERISK_INTEGRATION.md](./SIP_ASTERISK_INTEGRATION.md)
4. Community: Asterisk forums, SIP.js GitHub

Happy calling! 📞✨
