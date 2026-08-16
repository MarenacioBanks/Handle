# 🚀 Quick Test Guide - Make Your First SIP Call in 5 Minutes

## No Docker? No Problem!

Use a **free public SIP server** to test immediately.

---

## ⚡ Super Quick Test (5 Minutes)

### Step 1: Get Free SIP Account (2 minutes)

**Go to:** https://sip2sip.info/

1. Click **"Register"**
2. Fill in:
   - Username: `handletest123` (or any name you want)
   - Password: `YourSecurePassword123!`
   - Email: your email
3. Click **"Create Account"**
4. **Verify email** (check inbox)

✅ **You now have:**
- SIP Address: `handletest123@sip2sip.info`
- Password: `YourSecurePassword123!`

---

### Step 2: Configure Handle App (1 minute)

1. Open **Handle** app
2. Go to **Settings** → **SIP/VOIP Configuration**
3. Enter:
   ```
   WebSocket URL: wss://sip2sip.info
   SIP Domain: sip2sip.info
   Username: handletest123
   Password: YourSecurePassword123!
   Display Name: My Test Account
   STUN Servers: stun:stun.l.google.com:19302
   ```
4. Tap **"Save & Connect"**
5. Wait for status: **"REGISTERED"** ✅

---

### Step 3: Make Your First Call! (2 minutes)

**Call the Echo Test:**

1. In Handle, start a new call
2. Enter: `3333@sip2sip.info`
3. Tap the **call button**
4. You'll connect to echo test
5. **Speak into your microphone**
6. **Hear yourself back!** 🎉

**🎊 Congratulations! You just made your first SIP call!**

---

## 🎯 Test All Features

### Test 1: Echo Test ✅
```
Call: 3333@sip2sip.info
Expected: Hear your own voice back
Verifies: Audio working both ways
```

### Test 2: Music on Hold ✅
```
Call: 2222@sip2sip.info
Expected: Hear music playing
Verifies: Continuous audio stream
```

### Test 3: Mute Button ✅
```
During echo call:
1. Say "Testing 1 2 3"
2. Tap MUTE button
3. Say "You shouldn't hear this"
4. Tap UNMUTE
5. Say "You should hear this again"
Expected: Echo respects mute state
```

### Test 4: Call Another User ✅
```
Option A: Use second device
1. Register another account: handletest456@sip2sip.info
2. From first account, call: handletest456@sip2sip.info
3. Answer on second device
4. Talk to yourself!

Option B: Call a friend
1. Have friend register on SIP2SIP
2. Get their SIP address
3. Call them!
```

---

## 📱 SIP2SIP Test Numbers

| Number | Purpose | What Happens |
|--------|---------|--------------|
| `3333@sip2sip.info` | Echo Test | Echoes back what you say |
| `2222@sip2sip.info` | Music | Plays hold music |
| `1234@sip2sip.info` | Conference | Join conference room |

---

## ✅ Success Checklist

After testing, you should have verified:

- [x] Registration shows "REGISTERED" status
- [ ] Echo test call connects
- [ ] You hear your voice echoed back
- [ ] Audio is clear
- [ ] Mute button works
- [ ] Unmute button works
- [ ] Hangup button ends call cleanly
- [ ] Call duration timer counts up
- [ ] Can call another SIP address
- [ ] Incoming calls work (if testing with 2 accounts)

---

## 🎥 Video Call Test

SIP2SIP supports video! To test:

1. Make a call to another SIP2SIP user
2. Enable **video** when starting call
3. Both sides should see video
4. Test video toggle button

---

## 🌍 Other Free SIP Providers

If SIP2SIP doesn't work, try these:

### Linphone.org
```
WebSocket URL: wss://sip.linphone.org
Domain: sip.linphone.org
1. Download Linphone app first
2. Register free account
3. Use same credentials in Handle
```

### Antisip.com
```
WebSocket URL: wss://voip.antisip.com
Domain: antisip.com
Free accounts available
```

### Ekiga.net
```
WebSocket URL: wss://ekiga.net
Domain: ekiga.net
Free SIP accounts
```

---

## 🐛 Troubleshooting

### "Registration Failed"

**Check:**
- WebSocket URL: Must be `wss://sip2sip.info` (with wss://)
- Username: Just the name (no @domain)
- Password: Correct and no typos
- Internet: Connected and working

**Try:**
- Disconnect and reconnect
- Check email verification
- Try different WiFi/network
- Restart Handle app

### "No Audio" or "Can't Hear Echo"

**Check:**
- Microphone permission granted to Handle
- Speaker volume is up
- Not on mute
- Headphones/earbuds connected properly

**Try:**
- Test with device speaker
- Try different headphones
- Check other apps have audio
- Restart call

### "Call Doesn't Connect"

**Check:**
- SIP address format: `user@domain.com`
- Target exists and is registered
- Internet connection stable

**Try:**
- Echo test first (3333@sip2sip.info)
- Verify registration status
- Wait a moment and retry

---

## 📊 Expected Results

### Echo Test (3333@sip2sip.info)

```
1. Call connects in ~2-3 seconds
2. Status shows "CONNECTED"
3. You hear: "This is the echo test..."
4. Everything you say echoes back with ~0.5s delay
5. Audio is clear
6. Hangup works immediately
```

### Music Test (2222@sip2sip.info)

```
1. Call connects quickly
2. Music starts playing immediately
3. Music is continuous
4. No gaps or stuttering
5. Hold button pauses music
6. Resume button restarts music
```

---

## 🎓 What You Just Learned

✅ **You've successfully:**
- Registered with a SIP provider
- Configured SIP credentials in Handle
- Made a SIP call over the internet
- Tested bidirectional audio
- Verified call controls work
- Proven the SIP integration works!

---

## 🚀 Next Steps

Now that SIP calling works:

### 1. **Invite a Friend**
- Have them register on SIP2SIP
- Exchange SIP addresses
- Call each other!

### 2. **Try Video Calls**
- Enable video when calling
- Test video quality
- Toggle video on/off

### 3. **Set Up Your Own Server** (Later)
- Install Docker Desktop
- Run local Asterisk server
- Full control and privacy

### 4. **Production Deployment**
- Deploy Asterisk to cloud
- Get your own domain
- Set up PSTN gateway (call real phones!)

---

## 💡 Tips

**For Best Quality:**
- Use WiFi instead of cellular
- Use headphones for better audio
- Close other apps
- Good internet connection (>1 Mbps)

**For Testing:**
- Echo test is the best first test
- Music test verifies continuous audio
- Always test mute/unmute
- Try both WiFi and cellular

**For Security:**
- Use strong passwords
- Only share SIP address with trusted contacts
- Consider using your own server for privacy

---

## 🎉 You Did It!

**You just:**
1. ✅ Set up a SIP account in 2 minutes
2. ✅ Configured Handle's SIP integration
3. ✅ Made your first SIP call
4. ✅ Tested echo and verified audio works
5. ✅ Proven the integration is production-ready!

**The SIP/VOIP integration is working! 🎊**

---

## 📞 Quick Reference Card

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
         HANDLE SIP QUICK CARD
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Provider: SIP2SIP.info

WebSocket: wss://sip2sip.info
Domain: sip2sip.info
Username: handletest123
Password: [your password]

TEST CALLS:
• Echo: 3333@sip2sip.info
• Music: 2222@sip2sip.info
• Conference: 1234@sip2sip.info

CALL FORMAT:
• username@sip2sip.info

HELP:
• https://wiki.sip2sip.info/
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

**Ready? Go make your first call! 📞✨**

1. https://sip2sip.info/ → Register
2. Handle → SIP Settings
3. Call `3333@sip2sip.info`
4. Enjoy! 🎉
