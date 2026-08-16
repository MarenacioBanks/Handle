# Testing SIP Integration Without Docker

Since Docker isn't available, here are alternative ways to test the SIP/VOIP integration:

---

## Option 1: Use a Free Public SIP Server (Easiest)

Several providers offer free SIP testing accounts:

### 🌟 Recommended: SIP2SIP (Free Forever)

**Website:** https://sip2sip.info/

**Steps:**
1. Visit https://sip2sip.info/
2. Click "Register" → Create free account
3. You'll get credentials like:
   - Username: `yourname`
   - Domain: `sip2sip.info`
   - Password: (you set this)
   - SIP URI: `yourname@sip2sip.info`

**Configure in Handle:**
```
WebSocket URL: wss://sip2sip.info
SIP Domain: sip2sip.info
Username: yourname
Password: your-password
```

**Test Calls:**
- Echo test: `3333@sip2sip.info`
- Music: `2222@sip2sip.info`
- Call another SIP2SIP user

---

### Alternative: Linphone.org (Free)

**Website:** https://www.linphone.org/

**Steps:**
1. Download Linphone app (free on iOS/Android)
2. Create free account
3. Get your SIP credentials
4. Use same credentials in Handle

---

## Option 2: Install Docker Desktop

**If you want to run your own Asterisk server:**

### Windows:
1. Download Docker Desktop: https://www.docker.com/products/docker-desktop/
2. Install and restart computer
3. Open PowerShell and run:
   ```powershell
   docker --version
   ```
4. Then run our test setup:
   ```powershell
   docker-compose -f docker-compose.asterisk.yml up -d
   ```

### Mac:
1. Download Docker Desktop for Mac
2. Install and start Docker
3. Open Terminal and run the same commands

### Linux:
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install docker.io docker-compose
sudo systemctl start docker
sudo usermod -aG docker $USER
# Log out and back in

# Then run
docker-compose -f docker-compose.asterisk.yml up -d
```

---

## Option 3: Install Asterisk Natively (Advanced)

### Windows (WSL2 Required):
```powershell
# Install WSL2 first
wsl --install

# Inside WSL2 Ubuntu:
sudo apt update
sudo apt install asterisk
```

### Ubuntu/Debian:
```bash
sudo apt update
sudo apt install asterisk
sudo systemctl start asterisk
```

Then copy the config files from `asterisk-config/` to `/etc/asterisk/`

---

## Option 4: Use Online SIP Testing Service

### Try.jssip.net (Browser-based)

**Website:** https://tryit.jssip.net/

This is a web-based SIP client you can use to test:
1. Visit the website
2. Create a test account
3. Make test calls
4. Verify SIP.js works

---

## 🎯 Recommended Quick Test (No Install)

### Use SIP2SIP (5 Minutes Setup)

1. **Register at SIP2SIP:**
   - Go to https://sip2sip.info/
   - Click "Register"
   - Choose username (e.g., `handletest123`)
   - Set password
   - Confirm email

2. **Configure Handle App:**
   - Open Handle
   - Settings → SIP/VOIP Configuration
   - Enter:
     ```
     WebSocket URL: wss://sip2sip.info
     SIP Domain: sip2sip.info
     Username: handletest123
     Password: your-password
     ```
   - Save & Connect
   - Wait for "REGISTERED" ✅

3. **Make Test Call:**
   - Call `3333@sip2sip.info` (Echo test)
   - You should hear your voice back!

4. **Test with Another Device:**
   - Register another account: `handletest456@sip2sip.info`
   - From first account, call: `handletest456@sip2sip.info`
   - Answer on second device
   - Talk!

---

## 🔍 Verification Steps

Once connected to any SIP server:

### 1. Check Registration
- Status indicator shows "REGISTERED" (green)
- No error messages in app

### 2. Test Echo Call
- Call the echo test number
- Speak into mic
- Hear yourself back
- Verifies: Audio working both ways

### 3. Test Real Call
- Use two devices/accounts
- Make call from one to other
- Answer and talk
- Verifies: Full call flow working

### 4. Test Controls
- Mute button (other side shouldn't hear you)
- Unmute button (they hear you again)
- Hangup button (call ends cleanly)
- Verifies: All controls working

---

## 📱 Testing Checklist

- [ ] SIP registration successful
- [ ] Echo test call works
- [ ] Can hear echo clearly
- [ ] Mute button works
- [ ] Unmute button works
- [ ] Hangup button works
- [ ] Incoming call received (if testing with 2 accounts)
- [ ] Answer incoming call works
- [ ] Reject incoming call works
- [ ] Video call works (if server supports it)

---

## 🐛 Common Issues

### "Failed to Register"
- Check WebSocket URL is correct (wss:// not ws://)
- Verify username/password
- Check internet connection
- Try different SIP provider

### "No Audio"
- Check microphone permissions in app
- Verify speaker/headphones work
- Try echo test first
- Check if STUN server is reachable

### "Call Doesn't Connect"
- Verify both parties are registered
- Check SIP URI format (user@domain)
- Ensure target user exists
- Try echo test to verify server works

---

## 💡 Best Option for Quick Testing

**I recommend: SIP2SIP.info**

**Why:**
✅ Free forever
✅ No credit card required
✅ Works immediately
✅ Has echo test built-in
✅ Supports WebRTC/WebSocket
✅ SSL/TLS enabled
✅ Reliable service

**5-Minute Test Plan:**
1. Register on SIP2SIP (2 min)
2. Configure Handle (1 min)
3. Call echo test 3333@sip2sip.info (2 min)
4. Done! ✅

---

## 🎓 After Testing Works

Once you verify SIP calling works with a public server:

1. **Consider Docker for Development:**
   - Full control over server
   - Test advanced features
   - No external dependencies
   - Better for development

2. **Production Deployment:**
   - Set up your own Asterisk server
   - Use cloud provider (AWS, DigitalOcean, etc.)
   - Or use managed service (Twilio, Vonage)

3. **Add Features:**
   - PSTN gateway for phone calls
   - Conference rooms
   - Voicemail
   - Call recording

---

## 📞 Ready to Test Now?

**Fastest path:**

1. Go to https://sip2sip.info/ → Register
2. Open Handle → Settings → SIP/VOIP
3. Enter your SIP2SIP credentials
4. Save & Connect
5. Call `3333@sip2sip.info`
6. Speak and hear yourself!

**That's it! You're making SIP calls! 🎉**

---

## Need Help?

- SIP2SIP Help: https://wiki.sip2sip.info/
- Linphone Help: https://www.linphone.org/technical-corner/linphone
- Docker Install: https://docs.docker.com/get-docker/

Once you're ready to set up your own server, Docker is the easiest way!
