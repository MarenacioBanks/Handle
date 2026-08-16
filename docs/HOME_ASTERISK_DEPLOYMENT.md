# Deploying Asterisk + coturn on a Home-Hosted Linux Box

This is the runbook for wiring Handle's real SIP/VOIP calling to a
self-hosted Asterisk server on a machine at your home/office (a Linux box,
NAS, or Raspberry Pi — not a rented VPS). It assumes:

- The box already runs (or will run) **coturn** for TURN relay, currently
  reachable at `50.116.38.158` (see `turnserver.conf`).
- You own `handle.app` and can add DNS records for it at your registrar.
- Your home IP is not guaranteed static, so we use dynamic DNS.
- I (Claude) have **no remote access to this machine** — every command below
  you run yourself, over SSH, on the actual box.

Read the risk callouts in-line before you forward ports on your router —
this is a real production service the moment step 3 is done, not a lab
exercise.

---

## Architecture

```
iPhone (Handle app)
   │  wss://voip.handle.app:8089/ws   (SIP signaling, TLS)
   │  UDP 10000-10100                  (RTP audio media)
   │  UDP/TLS 3478 / 5349              (TURN relay, when direct P2P/NAT fails)
   ▼
Home router  ──port-forward──►  Linux box
                                   ├─ Docker: Asterisk (docker-compose.asterisk.yml)
                                   └─ coturn (native, systemd)
                                        both sharing one Let's Encrypt cert
                                        for voip.handle.app
```

One DNS name (`voip.handle.app`) is used for both services so there's a
single cert and a single renewal job to maintain.

---

## Step 1 — Dynamic DNS (DuckDNS)

Your ISP-assigned IP can change. DuckDNS gives you a free hostname that an
updater script keeps pointed at your current IP.

1. Go to https://www.duckdns.org, sign in, and claim a subdomain, e.g.
   `handle-voip.duckdns.org`. Copy the token shown on the page.
2. On the Linux box, install the updater as a cron job:

   ```bash
   mkdir -p ~/duckdns
   cat > ~/duckdns/duck.sh <<'EOF'
   echo url="https://www.duckdns.org/update?domains=handle-voip&token=YOUR_TOKEN_HERE&ip=" | curl -k -o ~/duckdns/duck.log -K -
   EOF
   chmod 700 ~/duckdns/duck.sh
   ( crontab -l 2>/dev/null; echo "*/5 * * * * ~/duckdns/duck.sh >/dev/null 2>&1" ) | crontab -
   ~/duckdns/duck.sh   # run once now, then check ~/duckdns/duck.log says "OK"
   ```

## Step 2 — Point voip.handle.app at DuckDNS

At your registrar's DNS panel (Namecheap/GoDaddy/etc.), add:

```
Type: CNAME
Host: voip
Value: handle-voip.duckdns.org.
TTL:  Automatic / 300
```

DNS propagation can take a few minutes to an hour. Verify with:

```bash
nslookup voip.handle.app
```
It should resolve to your current home IP.

## Step 3 — Router port forwarding

⚠ **This is the step that actually exposes your home network to the
internet.** Forward only what's listed — do not forward your SSH/admin
ports, and don't put the Linux box in the router's DMZ.

| Port(s)          | Proto | Forward to      | Purpose                              |
|-------------------|-------|------------------|---------------------------------------|
| 80                 | TCP   | Linux box        | Let's Encrypt HTTP-01 challenge (temporary, only needed during cert issuance/renewal) |
| 8089               | TCP   | Linux box        | Asterisk WSS (SIP signaling — what the app actually uses) |
| 10000–10100        | UDP   | Linux box        | Asterisk RTP media |
| 3478                | UDP+TCP | Linux box     | coturn STUN/TURN |
| 5349                | TCP   | Linux box        | coturn TURN-over-TLS |
| 49152–65535         | UDP   | Linux box        | coturn relay range (`min-port`/`max-port` in `turnserver.conf`) |

Do **not** forward 8088 (plain ws) or 5060 (plain SIP) unless you have a
specific reason (e.g. testing with a desktop SIP client on your LAN, or a
PSTN gateway). Both are magnets for automated scanning/toll-fraud bots and
the app never uses them once wss:// is live.

## Step 4 — TLS certificate (Let's Encrypt)

With port 80 forwarded and nothing else bound to it on the box:

```bash
sudo apt update && sudo apt install -y certbot
sudo certbot certonly --standalone -d voip.handle.app
```

This creates `/etc/letsencrypt/live/voip.handle.app/{fullchain,privkey}.pem`.
Certs expire every 90 days — set up auto-renewal with a deploy-hook that
copies the renewed cert into place for both services and restarts them:

```bash
sudo tee /etc/letsencrypt/renewal-hooks/deploy/handle-reload.sh <<'EOF'
#!/bin/bash
set -e
SRC=/etc/letsencrypt/live/voip.handle.app
DEST=/path/to/HandleV5/asterisk-config/keys
mkdir -p "$DEST"
cp "$SRC/fullchain.pem" "$SRC/privkey.pem" "$DEST/"
cd /path/to/HandleV5 && docker compose -f docker-compose.asterisk.yml restart asterisk
systemctl restart coturn
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/handle-reload.sh
# Run once by hand to seed the files (the hook only fires on renewal, not on issuance):
sudo bash /etc/letsencrypt/renewal-hooks/deploy/handle-reload.sh
```

(`certbot` installs its own systemd timer for renewal — nothing else to
schedule.)

## Step 5 — Deploy Asterisk

The repo's `docker-compose.asterisk.yml` and `asterisk-config/*.conf` are
already updated for TLS (wss on 8089, cert paths under
`asterisk-config/keys/`). On the Linux box:

```bash
git clone <your repo> HandleV5   # or pull latest if already cloned
cd HandleV5
docker compose -f docker-compose.asterisk.yml up -d
docker exec -it asterisk-handle asterisk -rx "pjsip show transports"
# should list transport-wss bound to 0.0.0.0:8089
```

**Before doing anything else**, replace the demo passwords in
`asterisk-config/pjsip.conf` (`password123`, `password456`, `password789`)
with real random secrets (`openssl rand -hex 16`) — the moment 8089 is
forwarded, those are public.

## Step 6 — Deploy/verify coturn

If coturn isn't already running as a systemd service on this box:

```bash
sudo apt install -y coturn
sudo cp turnserver.conf /etc/turnserver.conf
sudo sed -i 's/^#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn
```

In `/etc/turnserver.conf`, set `static-auth-secret` to a real secret
(`openssl rand -hex 32`) and make sure the **same value** is set as
`TURN_SECRET` in Supabase: Dashboard → Edge Functions →
`get-turn-credentials` → Secrets. They must match exactly or the app's
credential fetch will produce TURN creds coturn rejects.

```bash
sudo systemctl enable --now coturn
sudo systemctl status coturn
```

## Step 7 — Firewall + fail2ban

```bash
sudo ufw allow 80/tcp
sudo ufw allow 8089/tcp
sudo ufw allow 10000:10100/udp
sudo ufw allow 3478
sudo ufw allow 5349/tcp
sudo ufw allow 49152:65535/udp
sudo ufw enable

sudo apt install -y fail2ban
```

Add an Asterisk jail (`/etc/fail2ban/jail.local`):

```ini
[asterisk]
enabled  = true
port     = 8089,5060
filter   = asterisk
logpath  = /var/log/asterisk/security
maxretry = 5
bantime  = 3600
```

(Asterisk's security log lives inside the container volume
`asterisk-logs`; mount or tail it from the host, or run fail2ban with a
filter against `docker logs asterisk-handle` instead if you'd rather not
bind-mount it.)

## Step 8 — Verify from the outside

From a machine **not** on your home network (phone on cellular, or an
online TLS checker):

```bash
openssl s_client -connect voip.handle.app:8089 -alpn http/1.1 </dev/null
# should show a valid cert chain for voip.handle.app, not a self-signed warning

curl -v https://voip.handle.app:8089/ws \
  -H "Upgrade: websocket" -H "Connection: Upgrade" \
  -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGVzdA=="
# expect a 101 Switching Protocols or at least a TLS handshake succeeding
```

Register a SIP softphone (e.g. Zoiper, Linphone) using one of the
(re-passworded) test extensions against `wss://voip.handle.app:8089/ws`,
domain `voip.handle.app`, and confirm it registers, then call extension
`600` (echo test) and confirm you hear yourself.

## Step 9 — Point the app at it

Once Step 8 passes, update:

- Local `.env`:
  ```
  EXPO_PUBLIC_SIP_WEBSOCKET_URL=wss://voip.handle.app:8089/ws
  EXPO_PUBLIC_SIP_DOMAIN=voip.handle.app
  ```
- The same two keys as EAS `production` environment variables
  (`eas env:set production --name ... --value ...`), the same way
  `EXPO_PUBLIC_SUPABASE_URL` was wired in.
- Trigger a new `eas build --platform ios --profile production` so the
  values are baked into the next TestFlight build.

Ask me to do this last step once the server is verified reachable — I can
run the `eas env:set` + `eas build` commands the same way I did for
Supabase.

---

## Ongoing operational notes

- **Monitoring**: nothing here alerts you if the box or your home internet
  goes down. At minimum, set up an external uptime check (e.g. UptimeRobot
  hitting `https://voip.handle.app:8089/ws`) so you find out before your
  users do.
- **Bandwidth**: each concurrent call uses roughly 50–100 kbps per
  direction for Opus audio; video calls are substantially more. Home
  upload bandwidth is usually the bottleneck — check your plan's upload
  speed against expected concurrent usage.
- **Scaling past a handful of test users**: the static `pjsip.conf`
  entries (1000/1001/1002) don't scale to real Handle accounts. That needs
  either more static endpoints per user or Asterisk realtime (PJSIP
  backed by a database) — out of scope for this runbook, flag it when
  you're ready to move past manual testing.
