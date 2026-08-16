# Docker Asterisk Testing Guide

Complete guide for testing Handle's SIP/VOIP integration using Docker.

---

## Quick Start (2 Minutes)

```bash
# 1. Start Asterisk
docker-compose -f docker-compose.asterisk.yml up -d

# 2. Verify it's running
docker-compose -f docker-compose.asterisk.yml ps

# 3. Check logs
docker logs asterisk-handle

# 4. Access Asterisk CLI
docker exec -it asterisk-handle asterisk -rvvv
```

---

## Test Users (Pre-configured)

| Extension | Password    | Description |
|-----------|-------------|-------------|
| 1000      | password123 | Test User 1 |
| 1001      | password456 | Test User 2 |
| 1002      | password789 | Test User 3 |

---

## Configure Handle App

### Update `.env`:

```env
EXPO_PUBLIC_SIP_WEBSOCKET_URL=ws://localhost:8088/ws
EXPO_PUBLIC_SIP_DOMAIN=localhost
EXPO_PUBLIC_SIP_STUN_SERVERS=stun:stun.l.google.com:19302
```

### In Handle App:

1. Open **Settings → SIP/VOIP Configuration**
2. Enter credentials:
   - **WebSocket URL:** `ws://localhost:8088/ws`
   - **SIP Domain:** `localhost`
   - **Username:** `1000`
   - **Password:** `password123`
3. Tap **Save & Connect**
4. Wait for status: **REGISTERED** ✅

---

## Testing Scenarios

### Test 1: Echo Test (Extension 600)

**What it does:** Echoes back everything you say

```
1. Call extension: 600
2. You'll hear: "This is the Asterisk echo test..."
3. Speak into the mic
4. Hear your voice played back
5. Hangup when done
```

**Verifies:** Audio working bidirectionally

---

### Test 2: Music on Hold (Extension 601)

**What it does:** Plays hold music

```
1. Call extension: 601
2. Listen to music
3. Test mute button (music continues)
4. Test hold button
5. Hangup when done
```

**Verifies:** Continuous audio stream, hold functionality

---

### Test 3: Time Announcement (Extension 602)

**What it does:** Speaks current time

```
1. Call extension: 602
2. Listen to time announcement
3. Hangup
```

**Verifies:** Audio quality for speech

---

### Test 4: Extension-to-Extension Call

**Setup:** 
- Device A: Extension 1000
- Device B: Extension 1001 (use another phone/device)

**Test:**

```
Device A:
1. Call extension: 1001
2. Wait for Device B to answer

Device B:
1. See incoming call notification
2. Answer call
3. Talk with Device A

Both:
1. Test mute button
2. Test video toggle (if video call)
3. Test hold/resume
4. Hangup from either side
```

**Verifies:** Full call flow between two users

---

## Asterisk CLI Commands

Access the CLI:
```bash
docker exec -it asterisk-handle asterisk -rvvv
```

### Useful Commands:

```bash
# Show registered endpoints
*CLI> pjsip show endpoints

# Show active channels (calls)
*CLI> core show channels

# Show transport status
*CLI> pjsip show transports

# Show registrations
*CLI> pjsip show registrations

# Show RTP statistics (during call)
*CLI> rtp show stats

# Reload PJSIP configuration
*CLI> module reload res_pjsip.so

# Increase verbosity
*CLI> core set verbose 5

# Enable debug
*CLI> core set debug 5

# Enable PJSIP logging
*CLI> pjsip set logger on

# Exit CLI
*CLI> exit
```

---

## Monitoring Calls

### Watch Real-Time Logs:

```bash
# Follow all logs
docker logs -f asterisk-handle

# Just errors/warnings
docker logs asterisk-handle 2>&1 | grep -i "error\|warning"

# Watch specific log file
docker exec asterisk-handle tail -f /var/log/asterisk/messages
```

### Check Registration:

```bash
# In Asterisk CLI
*CLI> pjsip show endpoints

# Should show something like:
# Endpoint: 1000/1000  Not in use  0 of inf
#     InAuth: auth1000/1000
#     Aor: 1000  1
#       Contact: 1000/sip:1000@192.168.x.x Online  0.000
```

### During Call:

```bash
*CLI> core show channels verbose

# Shows:
# - Caller ID
# - Extension called
# - Call state (Up, Ringing, etc.)
# - Duration
```

---

## Troubleshooting

### Problem: Container won't start

```bash
# Check logs
docker logs asterisk-handle

# Check if ports are in use
netstat -an | grep -E "8088|5060|10000"

# Stop conflicting services
sudo systemctl stop asterisk  # if running locally

# Restart container
docker-compose -f docker-compose.asterisk.yml restart
```

### Problem: Can't register

**Check 1: Asterisk is running**
```bash
docker ps | grep asterisk
```

**Check 2: WebSocket is accessible**
```bash
# Install wscat if needed
npm install -g wscat

# Test connection
wscat -c ws://localhost:8088/ws
# Should connect without errors
```

**Check 3: Credentials are correct**
```bash
docker exec asterisk-handle grep -A5 "1000" /etc/asterisk/pjsip.conf
```

**Check 4: Asterisk logs**
```bash
docker logs asterisk-handle 2>&1 | grep -i "registration\|auth"
```

### Problem: No audio

**Check 1: RTP ports are open**
```bash
# Should show ports 10000-10100 mapped
docker port asterisk-handle
```

**Check 2: Firewall (if on remote server)**
```bash
sudo ufw allow 10000:10100/udp
```

**Check 3: STUN server**
- Verify `stun.l.google.com:19302` is reachable from your device

**Check 4: Codec compatibility**
```bash
# In Asterisk CLI during call
*CLI> core show channel PJSIP/1000-xxx

# Look for "NativeFormats" - should show opus, ulaw, or alaw
```

### Problem: Incoming call doesn't ring

**Check 1: Dial command is correct**
```bash
docker exec asterisk-handle grep "Dial" /etc/asterisk/extensions.conf
```

**Check 2: Extension exists**
```bash
# In Asterisk CLI
*CLI> dialplan show from-internal
```

---

## Advanced Testing

### Enable Full Debug Logging

Edit `asterisk-config/logger.conf`:
```ini
[logfiles]
full => notice,warning,error,debug,verbose
pjsip.log => verbose,debug,notice,warning,error
```

Restart:
```bash
docker-compose -f docker-compose.asterisk.yml restart
```

View logs:
```bash
docker exec asterisk-handle tail -f /var/log/asterisk/full
docker exec asterisk-handle tail -f /var/log/asterisk/pjsip.log
```

### Test NAT Traversal

```bash
# Check ICE candidates being generated
# In Asterisk CLI during call setup:
*CLI> core set verbose 5

# You should see ICE-related messages like:
# "ICE candidate added"
# "ICE negotiation complete"
```

### Test Multiple Concurrent Calls

```bash
# Register 3 devices (1000, 1001, 1002)
# Make simultaneous calls:
# - 1000 calls 601 (music)
# - 1001 calls 600 (echo)
# - 1002 calls 1000

# In Asterisk CLI:
*CLI> core show channels

# Should show all active calls
```

### Stress Test

```bash
# Call echo test repeatedly
for i in {1..10}; do
  echo "Call #$i"
  # Make call, wait 5 seconds, hangup
  sleep 5
done

# Monitor resource usage
docker stats asterisk-handle
```

---

## Configuration Customization

### Add More Users

Edit `asterisk-config/pjsip.conf`:

```ini
[1003](webrtc_template)
auth=auth1003
aors=1003
callerid="Test User 1003" <1003>

[auth1003]
type=auth
auth_type=userpass
username=1003
password=password999

[1003]
type=aor
max_contacts=5
remove_existing=yes
```

Reload:
```bash
docker exec asterisk-handle asterisk -rx "module reload res_pjsip.so"
```

### Change Codecs

Edit `asterisk-config/pjsip.conf`:

```ini
[webrtc_template](!)
; Change from:
allow=!all,opus,ulaw,alaw

; To (video support):
allow=!all,opus,vp8,h264,ulaw
```

### Add Conference Room

Edit `asterisk-config/extensions.conf`:

```ini
[from-internal]
exten => 8000,1,NoOp(Conference Room)
exten => 8000,n,Answer()
exten => 8000,n,ConfBridge(8000)
exten => 8000,n,Hangup()
```

---

## Cleanup

### Stop Asterisk:
```bash
docker-compose -f docker-compose.asterisk.yml down
```

### Stop and Remove Data:
```bash
docker-compose -f docker-compose.asterisk.yml down -v
```

### Restart Fresh:
```bash
docker-compose -f docker-compose.asterisk.yml down -v
docker-compose -f docker-compose.asterisk.yml up -d
```

---

## Production Deployment

When ready for production:

1. **Enable SSL:**
   - Get SSL certificate (Let's Encrypt)
   - Uncomment TLS sections in `http.conf`
   - Use `wss://` instead of `ws://`

2. **Secure Passwords:**
   - Change from `password123` to strong passwords
   - Use environment variables

3. **Firewall:**
   - Only expose necessary ports
   - Use VPN or whitelist IPs

4. **Monitoring:**
   - Set up Prometheus/Grafana
   - Monitor call quality metrics
   - Alert on failures

5. **Backups:**
   - Backup configuration files
   - Backup voicemail (if used)
   - Backup call recordings

---

## Next Steps

Once testing is successful:

1. ✅ Basic calling works
2. ✅ Audio is clear
3. ✅ Multiple users can call
4. 🚀 Deploy to production server
5. 🚀 Configure SSL/TLS
6. 🚀 Add PSTN gateway (Twilio/Vonage)
7. 🚀 Implement advanced features

---

**Ready to test? Run:**
```bash
docker-compose -f docker-compose.asterisk.yml up -d
```

**Happy testing! 🎉📞**
