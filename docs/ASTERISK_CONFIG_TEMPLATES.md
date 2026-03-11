# Asterisk Configuration Templates

Complete configuration templates for integrating Asterisk with Handle.

---

## Basic WebRTC Configuration

### http.conf
```ini
[general]
enabled=yes
bindaddr=0.0.0.0
bindport=8088

; For production, enable TLS
tlsenable=yes
tlsbindaddr=0.0.0.0:8089
tlscertfile=/etc/asterisk/keys/asterisk.pem
tlsprivatekey=/etc/asterisk/keys/asterisk.key

; Session timeout
sessiontimeout=30000
```

### pjsip.conf
```ini
;================================
; Transport Configuration
;================================

[transport-ws]
type=transport
protocol=ws
bind=0.0.0.0:8088

[transport-wss]
type=transport
protocol=wss
bind=0.0.0.0:8089

;================================
; WebRTC Template
;================================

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
use_avpf=yes
media_use_received_transport=yes
rtcp_mux=yes

;================================
; User Endpoints
;================================

; User 1000
[1000](webrtc_template)
auth=auth1000
aors=1000
callerid="User 1000" <1000>

[auth1000]
type=auth
auth_type=userpass
username=1000
password=ChangeMe123!

[1000]
type=aor
max_contacts=5
remove_existing=yes

; User 1001
[1001](webrtc_template)
auth=auth1001
aors=1001
callerid="User 1001" <1001>

[auth1001]
type=auth
auth_type=userpass
username=1001
password=ChangeMe456!

[1001]
type=aor
max_contacts=5
remove_existing=yes

; Add more users as needed
```

### extensions.conf
```ini
[general]
static=yes
writeprotect=no

[globals]
; Global variables

[from-internal]
; Extension to extension calling
exten => _1XXX,1,NoOp(Calling ${EXTEN})
exten => _1XXX,n,Dial(PJSIP/${EXTEN},30)
exten => _1XXX,n,Hangup()

; Echo test
exten => 600,1,NoOp(Echo Test)
exten => 600,n,Answer()
exten => 600,n,Playback(demo-echotest)
exten => 600,n,Echo()
exten => 600,n,Hangup()

; Music on hold
exten => 601,1,NoOp(Music on Hold Test)
exten => 601,n,Answer()
exten => 601,n,MusicOnHold()

; Time announcement
exten => 602,1,NoOp(Time Announcement)
exten => 602,n,Answer()
exten => 602,n,SayUnixTime(${EPOCH})
exten => 602,n,Hangup()

; Voicemail (if configured)
exten => *98,1,NoOp(Voicemail Check)
exten => *98,n,VoiceMailMain(${CALLERID(num)}@default)
exten => *98,n,Hangup()
```

### rtp.conf
```ini
[general]
rtpstart=10000
rtpend=20000
icesupport=yes
stunaddr=stun.l.google.com:19302
turnaddr=
turnusername=
turnpassword=
```

---

## Production Configuration with Security

### pjsip.conf (Production)
```ini
[transport-wss]
type=transport
protocol=wss
bind=0.0.0.0:8089
external_media_address=YOUR.PUBLIC.IP.HERE
external_signaling_address=YOUR.PUBLIC.IP.HERE

[acl]
type=acl
deny=0.0.0.0/0.0.0.0
permit=192.168.1.0/24  ; Your internal network
permit=YOUR.PUBLIC.IP.HERE/32  ; Your server

[webrtc_template](!)
type=endpoint
context=from-internal
transport=transport-wss
allow=!all,opus
webrtc=yes
ice_support=yes
media_encryption=dtls
dtls_auto_generate_cert=no
dtls_cert_file=/etc/asterisk/keys/asterisk.pem
dtls_private_key=/etc/asterisk/keys/asterisk.key
dtls_ca_file=/etc/asterisk/keys/ca.pem
dtls_verify=fingerprint
dtls_setup=actpass
use_avpf=yes
media_use_received_transport=yes
rtcp_mux=yes
direct_media=no
acl=acl

; Rate limiting
deny=0.0.0.0/0.0.0.0
permit=YOUR.ALLOWED.NETWORKS

; Security settings
max_auth_attempts=3
auth_rejection_permanent=yes
```

---

## PSTN Gateway Integration

### With Twilio

```ini
;================================
; Twilio Trunk Configuration
;================================

[twilio]
type=registration
transport=transport-udp
outbound_auth=twilio_auth
server_uri=sip:yourdomain.pstn.twilio.com
client_uri=sip:+15551234567@yourdomain.pstn.twilio.com
retry_interval=60

[twilio_auth]
type=auth
auth_type=userpass
username=YOUR_TWILIO_USERNAME
password=YOUR_TWILIO_PASSWORD

[twilio_endpoint]
type=endpoint
context=from-twilio
transport=transport-udp
outbound_auth=twilio_auth
aors=twilio
allow=!all,ulaw,alaw
from_domain=yourdomain.pstn.twilio.com

[twilio]
type=aor
contact=sip:yourdomain.pstn.twilio.com

[twilio]
type=identify
endpoint=twilio_endpoint
match=54.172.60.0/23
match=54.244.51.0/24

;================================
; Dialplan for PSTN
;================================

[from-internal]
; Outbound to PSTN (US/Canada)
exten => _1NXXNXXXXXX,1,NoOp(Outbound call to ${EXTEN})
exten => _1NXXNXXXXXX,n,Set(CALLERID(num)=+15551234567)
exten => _1NXXNXXXXXX,n,Dial(PJSIP/${EXTEN}@twilio,60)
exten => _1NXXNXXXXXX,n,Hangup()

; International (adjust as needed)
exten => _011.,1,NoOp(International call to ${EXTEN})
exten => _011.,n,Dial(PJSIP/${EXTEN}@twilio,60)
exten => _011.,n,Hangup()

[from-twilio]
; Incoming from PSTN
exten => _+1NXXNXXXXXX,1,NoOp(Incoming call from ${CALLERID(num)})
exten => _+1NXXNXXXXXX,n,Dial(PJSIP/1000,30)  ; Ring extension 1000
exten => _+1NXXNXXXXXX,n,VoiceMail(1000@default,u)
exten => _+1NXXNXXXXXX,n,Hangup()
```

### With Vonage (Nexmo)

```ini
[vonage]
type=registration
transport=transport-udp
outbound_auth=vonage_auth
server_uri=sip:sip.nexmo.com
client_uri=sip:YOUR_VONAGE_NUMBER@sip.nexmo.com
retry_interval=60

[vonage_auth]
type=auth
auth_type=userpass
username=YOUR_API_KEY
password=YOUR_API_SECRET

[vonage_endpoint]
type=endpoint
context=from-vonage
transport=transport-udp
outbound_auth=vonage_auth
aors=vonage
allow=!all,ulaw,alaw

[vonage]
type=aor
contact=sip:sip.nexmo.com

[vonage]
type=identify
endpoint=vonage_endpoint
match=5.10.112.0/20
```

---

## Advanced Features

### Call Recording

```ini
[from-internal]
exten => _1XXX,1,NoOp(Recording call to ${EXTEN})
exten => _1XXX,n,Set(MIXMONITOR_FILENAME=/var/spool/asterisk/monitor/${UNIQUEID}.wav)
exten => _1XXX,n,MixMonitor(${MIXMONITOR_FILENAME})
exten => _1XXX,n,Dial(PJSIP/${EXTEN},30)
exten => _1XXX,n,Hangup()
```

### Conference Rooms

```ini
; confbridge.conf
[general]

[default_bridge]
type=bridge
video_mode=follow_talker

[default_user]
type=user
admin=no
marked=no
startmuted=no
music_on_hold_when_empty=yes

; extensions.conf
[from-internal]
exten => 8000,1,NoOp(Conference Room)
exten => 8000,n,Answer()
exten => 8000,n,ConfBridge(8000,default_bridge,default_user)
exten => 8000,n,Hangup()
```

### Voicemail

```ini
; voicemail.conf
[general]
format=wav49|gsm|wav
maxmsg=100
maxsecs=180
minsecs=3
maxgreet=60
skipms=3000
maxsilence=10
silencethreshold=128

[default]
1000 => 1234,User 1000,user1000@example.com
1001 => 5678,User 1001,user1001@example.com

; extensions.conf
[from-internal]
; Voicemail deposit
exten => _1XXX,n,VoiceMail(${EXTEN}@default,u)

; Voicemail retrieval
exten => *98,1,VoiceMailMain(${CALLERID(num)}@default)
```

### Call Forwarding

```ini
[from-internal]
; Enable call forwarding
exten => *72,1,NoOp(Enable Call Forwarding)
exten => *72,n,Read(FORWARD_TO,enter-num-to-forward,10)
exten => *72,n,Set(DB(CF/${CALLERID(num)})=${FORWARD_TO})
exten => *72,n,Playback(call-fwd-on)
exten => *72,n,Hangup()

; Disable call forwarding
exten => *73,1,NoOp(Disable Call Forwarding)
exten => *73,n,DBdel(CF/${CALLERID(num)})
exten => *73,n,Playback(call-fwd-off)
exten => *73,n,Hangup()

; Check for forwarding
exten => _1XXX,1,NoOp(Calling ${EXTEN})
exten => _1XXX,n,Set(FORWARD=${DB(CF/${EXTEN})})
exten => _1XXX,n,GotoIf($["${FORWARD}" != ""]?forward:dial)
exten => _1XXX,n(forward),Dial(PJSIP/${FORWARD},30)
exten => _1XXX,n,Hangup()
exten => _1XXX,n(dial),Dial(PJSIP/${EXTEN},30)
exten => _1XXX,n,Hangup()
```

---

## Docker Compose Setup

```yaml
version: '3.8'

services:
  asterisk:
    image: asterisk/asterisk:20
    container_name: asterisk-handle
    restart: unless-stopped
    ports:
      - "8088:8088"     # WebSocket
      - "8089:8089"     # WebSocket Secure
      - "5060:5060/udp" # SIP
      - "10000-20000:10000-20000/udp" # RTP
    volumes:
      - ./asterisk/config:/etc/asterisk
      - ./asterisk/recordings:/var/spool/asterisk/monitor
      - ./asterisk/voicemail:/var/spool/asterisk/voicemail
      - ./asterisk/keys:/etc/asterisk/keys
    environment:
      - TZ=America/New_York
    networks:
      - voip-network

  # Optional: Web GUI (FreePBX)
  freepbx:
    image: tiredofit/freepbx:latest
    container_name: freepbx-handle
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./freepbx/data:/data
      - ./freepbx/logs:/var/log
    environment:
      - DB_EMBEDDED=TRUE
      - RTP_START=10000
      - RTP_FINISH=20000
    networks:
      - voip-network

networks:
  voip-network:
    driver: bridge
```

---

## Monitoring & Logging

### logger.conf
```ini
[general]
dateformat=%F %T

[logfiles]
console => notice,warning,error
messages => notice,warning,error
full => notice,warning,error,debug,verbose

; Security logging
security => security

; SIP/PJSIP debugging
pjsip.log => verbose,debug
```

### Enable Debug Mode

```bash
# Asterisk CLI
*CLI> core set verbose 5
*CLI> core set debug 5
*CLI> pjsip set logger on

# View real-time logs
*CLI> tail -f /var/log/asterisk/full
```

---

## Fail2Ban Configuration

### /etc/fail2ban/filter.d/asterisk.conf
```ini
[Definition]
failregex = ^.*NOTICE.* .*: Registration from '.*' failed for '<HOST>:.*' - Wrong password
            ^.*NOTICE.* .*: Registration from '.*' failed for '<HOST>:.*' - No matching peer found
            ^.*NOTICE.* .*: Call from '.*' \(<HOST>:.*\) to extension '.*' rejected because extension not found

ignoreregex =
```

### /etc/fail2ban/jail.local
```ini
[asterisk]
enabled = true
port = 5060,5061,8088,8089
filter = asterisk
logpath = /var/log/asterisk/messages
maxretry = 5
bantime = 3600
findtime = 600
```

---

**Use these templates as a starting point and customize for your specific needs!**
