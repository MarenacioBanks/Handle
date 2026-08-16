 Identity Layer The “Handle”

 need a globally unique username system that maps a Handle → communication endpoints.

 Custom identity service (your own database + OAuth2/OpenID Connect)
• 	Decentralized identifiers (DIDs) if you want future-proof, portable identities
• 	Azure Active Directory B2C or Auth0 for managed identity

 identity service must store:
• 	SIP address (for VoIP)
• 	Push notification tokens
• 	Email address (optional)
• 	Public keys (if you want E2E encryption)
• 	Presence status (online/offline)

📞 Voice Calling (VoIP over SIP)
Protocols & Libraries
• 	SIP (Session Initiation Protocol) for call setup
• 	RTP/SRTP for media transport
• 	WebRTC for mobile/desktop apps
Implementation Options
• 	PJSIP (native SIP stack for iOS/Android)
• 	JSSIP (if you want WebRTC-based SIP)
• 	Asterisk or FreeSWITCH as your SIP server
• 	Kamailio for SIP routing at scale

Cloud Providers (managed)
• 	Azure Communication Services (ACS) supports voice calling, VoIP, PSTN, and call automation.
• 	Twilio Voice

🎥 Video Calling
Technologies
• 	WebRTC (mandatory for modern video)
• 	TURN/STUN servers (e.g., Coturn)
• 	SFU/MCU for group calls (e.g., Jitsi Videobridge, mediasoup)
Libraries
• 	WebRTC Native SDK (iOS/Android)
• 	mediasoup-client
• 	Jitsi SDK

Managed Providers
• 	Azure Communication Services (voice + video)
• 	Twilio Video
• 	Agora.io

💬 Messaging (SMS-like, but without phone numbers)
You have two paths:
A. Your own messaging protocol
• 	Use WebSockets for real-time messaging
• 	Use MQTT for lightweight pub/sub
• 	Use Matrix protocol if you want federation + E2E encryption
B. Cloud messaging APIs
• 	Azure Communication Services Chat (rich text chat)
• 	Twilio Conversations
• 	Firebase Cloud Messaging for push notifications

✉️ Email Integration
If you want users to send/receive email via their Handle:
Options
• 	Azure Communication Services Email (built-in email APIs)
• 	SendGrid
• 	Mailgun
• 	Amazon SES
You can map: Handle → user@handle.app (proxy email)

📱 SMS (If you want to support real SMS)
Even though your platform is numberless, you may still want to send/receive SMS to/from the PSTN.
Providers
• 	Azure Communication Services SMS (send/receive SMS)
• 	Twilio SMS
• 	Vonage SMS

🔗 Backend Architecture
Recommended Stack
• 	Node.js, Go, or Rust for real-time services
• 	PostgreSQL or CockroachDB for identity + messaging metadata
• 	Redis for presence + ephemeral state
• 	Kafka or RabbitMQ for event distribution

• 	Kubernetes for scaling microservices
Key Services
• 	Identity service (Handle registry)
• 	SIP/VoIP service
• 	Messaging service
• 	Video service
• 	Notification service
• 	Email service
• 	Media relay (TURN/STUN)
• 	Analytics + logging

🔐 Security & Encryption
• 	TLS everywhere
• 	SRTP for voice/video encryption
• 	DTLS-SRTP for WebRTC
• 	E2E encryption for messaging (Signal protocol or Matrix Olm/Megolm)
• 	OAuth2/OpenID Connect for authentication

Handle app would work like this:
1. 	User signs up → gets a unique Handle.
2. 	Handle maps to:
• 	SIP URI (e.g., sip:john@handle.app)
• 	Messaging endpoint
• 	Video endpoint
• 	Email alias
3. 	When a user initiates communication:
• 	Your identity service resolves the Handle → endpoints.
• 	Your SIP server or WebRTC signaling server sets up the call.
• 	Your messaging server routes messages.
• 	Your video SFU handles video streams.
• 	Your email service sends/receives email.
This is essentially a Unified Communications platform, similar to enterprise UC systems that integrate voice, video, messaging, and email.

🧠 Non‑Obvious Insight
The biggest challenge is interoperability. If you want Handle to replace phone numbers, you need:
• 	A universal identity system
• 	A way to bridge to PSTN (optional)
• 	A consistent user experience across all communication types
Using a platform like Azure Communication Services gives you voice, video, SMS, email, and chat under one umbrella, which dramatically reduces engineering complexity.

**Planning architecture structure**

Handle into a concrete, end‑to‑end architecture you could actually build and evolve.

---

## High level vision

Handle is a **username‑based unified communications platform**. A single Handle (e.g. `@alex`) can be used for:

- **App‑to‑app VoIP calls** (SIP/WebRTC)
- **Video calls**
- **In‑app messaging** (SMS‑like, but numberless)
- **Optional bridges** to:
  - Real **SMS** (PSTN)
  - **Email** (proxy addresses)

Everything hangs off one core: the **Identity & Routing Service** that maps a Handle to all reachable endpoints.

---

## Core architecture overview

### Main layers

1. **Client layer**
   - Handle Mobile App (iOS, Android)
   - Optional Web client (later)

2. **Edge & real‑time layer**
   - API Gateway
   - WebSocket gateway
   - TURN/STUN servers
   - SIP edge (if using SIP directly)

3. **Core services layer**
   - Identity & Profile Service
   - Session & Presence Service
   - Signaling Service (calls & video)
   - Messaging Service
   - Media Service (SFU/MCU for video)
   - Notification Service (push, in‑app)
   - Email & SMS Bridge Service
   - Billing/Plans Service (if monetized)
   - Analytics & Logging Service

4. **Data & infrastructure layer**
   - Relational DB (PostgreSQL)
   - Cache (Redis)
   - Object storage (media, logs)
   - Message bus (Kafka/RabbitMQ)
   - Orchestration (Kubernetes)

---

## Identity and Handle system

This is the heart of Handle. Everything else depends on it.

### Identity & profile service

- **Responsibilities:**
  - Register users and assign unique Handles (`@name`)
  - Store auth credentials (via external IdP)
  - Map Handle → internal user ID
  - Store routing info:
    - Registered devices
    - Push tokens
    - SIP/WebRTC endpoints
    - Email alias
  - Store public keys (for E2E encryption, if you go that route)

- **Tech choices:**
  - **Auth:** OAuth2/OpenID Connect (Auth0, Azure AD B2C, or custom Keycloak)
  - **DB:** PostgreSQL (tables: `users`, `handles`, `devices`, `keys`, `settings`)
  - **API:** REST/GraphQL for profile lookup and updates

### Handle resolution flow

1. Client wants to call `@jordan`.
2. Client hits **Identity API**: `GET /resolve/@jordan`.
3. Service returns:
   - `user_id`
   - capabilities: `{ voice: true, video: true, messaging: true, email_alias: "jordan@handle.app" }`
   - current presence (from Presence Service)
4. Client passes `user_id` to Signaling/Messaging services.

---

## Real‑time communication: calls and video

### Signaling service

- **Responsibilities:**
  - Set up, update, and tear down sessions for:
    - Voice calls
    - Video calls
  - Exchange SDP/WebRTC offers/answers
  - Manage call states (ringing, accepted, ended)
  - Integrate with Presence Service

- **Tech:**
  - **Protocol:** WebSockets for signaling
  - **Backend:** Node.js/Go
  - **Data:** Redis for active sessions, PostgreSQL for call history

### Media path

- **App‑to‑app calls:**
  - Use **WebRTC** for both voice and video.
  - Use **TURN/STUN** (e.g. Coturn) for NAT traversal.
  - For 1:1 calls, peer‑to‑peer when possible; relay via TURN when needed.

- **Group calls:**
  - Use an **SFU** (Selective Forwarding Unit) like mediasoup or Jitsi Videobridge.
  - Media Service manages rooms, participants, and forwarding.

### Optional SIP integration

If you want SIP compatibility or PSTN bridging:

- **SIP server:** Asterisk/FreeSWITCH/Kamailio
- **Mapping:**
  - Handle → SIP URI (e.g. `sip:alex@handle.app`)
- **Use case:**
  - Interop with SIP devices
  - PSTN calling via SIP trunk providers

---

## Messaging architecture

You want SMS‑like messaging, but Handle‑native.

### Messaging service

- **Responsibilities:**
  - 1:1 and group messaging
  - Message delivery, read receipts, typing indicators
  - Attachments (via object storage)
  - Conversation history

- **Tech:**
  - **Transport:** WebSockets (real‑time) + push notifications (offline)
  - **DB:** PostgreSQL (`conversations`, `messages`, `participants`)
  - **Cache:** Redis for active conversations, last read pointers
  - **Bus:** Kafka/RabbitMQ for fan‑out, analytics, and notifications

### E2E encryption (optional but powerful)

- **Approach:**
  - Use a Signal‑like protocol or Matrix’s Olm/Megolm.
  - Store only encrypted payloads server‑side.
  - Identity Service stores public identity keys; device keys stored per device.

---

## Email and SMS bridging

These are “edge” features that make Handle useful in the real world.

### Email bridge service

- **Concept:**
  - Each user gets a proxy email: `handle@handle.app`.
  - Outgoing email: from app → Email Bridge → SMTP provider.
  - Incoming email: provider webhook → Email Bridge → map to Handle → deliver as in‑app message or “email view”.

- **Tech:**
  - Providers: SendGrid/Mailgun/Azure Communication Services Email
  - DB: store email metadata and content (or just metadata + link to object storage)
  - Security: spam filtering, rate limiting, abuse detection

### SMS bridge service

- **Concept:**
  - Handle can send/receive real SMS via pooled phone numbers.
  - Outgoing: app → SMS Bridge → SMS provider (Twilio/ACS/Vonage).
  - Incoming: provider webhook → SMS Bridge → map to Handle → show as conversation with a phone contact.

- **Tech:**
  - Providers: Twilio / Azure Communication Services SMS
  - DB: map external phone numbers to conversations
  - Policies: per‑user limits, anti‑spam, billing hooks

---

## Presence, notifications, and sessions

### Presence & session service

- **Responsibilities:**
  - Track online/offline/idle per device
  - Track active calls and ongoing sessions
  - Provide quick presence lookups to other services

- **Tech:**
  - WebSocket connections tracked in Redis
  - Heartbeats from clients
  - Presence events published on message bus

### Notification service

- **Responsibilities:**
  - Push notifications (APNs, FCM)
  - In‑app notifications (via WebSockets)
  - Notification templates and preferences

- **Tech:**
  - Worker service consuming events from Kafka/RabbitMQ
  - Integrations with APNs/FCM
  - DB for notification preferences

---

## Mobile app architecture

### Client responsibilities

- **Identity & auth:**
  - Login via OAuth2/OIDC
  - Store tokens securely (Keychain/Keystore)

- **Real‑time:**
  - Maintain WebSocket connection to:
    - Signaling Service
    - Messaging Service (or a unified gateway)
  - Handle reconnection and backoff

- **Media:**
  - Use WebRTC SDK for voice/video
  - Integrate with OS call UI (CallKit on iOS, ConnectionService on Android)

- **Offline & sync:**
  - Local database (SQLite/Room/Core Data) for messages and call logs
  - Background sync when app resumes
  - Push notifications to wake app for incoming calls/messages

- **UI:**
  - Unified “Handle” contact view:
    - Call, video, message, email from one profile
  - Conversations list (Handle‑native + SMS + email threads)
  - Call history

---

## Data model sketch

### Key entities

- **User**
  - `id`, `handle`, `display_name`, `avatar_url`, `created_at`
- **Device**
  - `id`, `user_id`, `platform`, `push_token`, `last_seen`
- **Conversation**
  - `id`, `type` (direct/group/sms/email), `created_at`
- **ConversationParticipant**
  - `conversation_id`, `user_id`, `role`
- **Message**
  - `id`, `conversation_id`, `sender_id`, `type`, `content`, `created_at`, `status`
- **Call**
  - `id`, `caller_id`, `callee_id` (or group), `type` (voice/video), `started_at`, `ended_at`, `status`
- **ExternalMapping**
  - `id`, `conversation_id`, `external_type` (sms/email), `external_id` (phone/email)

---

## Cross‑cutting concerns

### Security

- **Transport:** TLS everywhere.
- **Auth:** OAuth2/OIDC tokens on all APIs.
- **Media:** DTLS‑SRTP for WebRTC, SRTP for SIP.
- **Data:** Encrypt sensitive fields at rest; consider E2E for messages.
- **Abuse:** Rate limiting, spam detection, fraud monitoring.

### Observability

- **Logging:** Structured logs from all services.
- **Metrics:** Prometheus/OpenTelemetry for latency, error rates, call quality.
- **Tracing:** Distributed tracing across services.

---

## Phased implementation roadmap

To keep this buildable, stage it:

### Phase 1: Core Handle + messaging

1. Identity & Handle Service
2. Auth integration
3. Messaging Service (1:1)
4. WebSocket gateway + push notifications
5. Mobile app with:
   - Registration/login
   - Handle search
   - Messaging

### Phase 2: Voice & video

1. Signaling Service
2. WebRTC integration (1:1 calls)
3. TURN/STUN deployment
4. Call UI in mobile apps
5. Call history

### Phase 3: Bridges & groups

1. Group messaging
2. Group calls with SFU
3. SMS Bridge Service
4. Email Bridge Service

### Phase 4: Hardening & scale

1. Multi‑region deployment
2. Advanced analytics and quality metrics
3. E2E encryption rollout
4. Monetization/billing if desired

---


# for preview channel (internal testers)
eas update --channel preview --message "Fix handle availability and login routing"

# or for production
eas update --channel production --message "Fix handle availability and login routing"
The only time you'd need a full eas build rebuild is if you changed:

Native dependencies (package.json → new native module)
app.json / app.config.js (bundle ID, permissions, plugins)
Native code in ios/ or android/ folders

What I did in the repo
asterisk-config/http.conf & asterisk-config/pjsip.conf — enabled the transport-wss on 8089 with cert paths, switched the WebRTC endpoint template to use it (iOS requires TLS WebSocket; plain ws:// on 8088 will be rejected by App Transport Security on a real device).
docker-compose.asterisk.yml — exposed 8089, wired in a cert volume mount, added comments on which ports are actually safe to forward.
turnserver.conf — pointed the TLS cert paths at the same domain as Asterisk, so there's one cert/one DNS name for both services.
docs/HOME_ASTERISK_DEPLOYMENT.md — the full runbook: DuckDNS setup, the registrar CNAME, exactly which ports to forward (and which not to — plain SIP/ws are bot magnets, skip them), Let's Encrypt cert issuance + auto-renewal hook, firewall/fail2ban hardening, and verification steps.
What only you can do (I have no access to that box)
Walk through the runbook in order — it's written as copy-pasteable commands. The two things worth flagging up front:

The test SIP passwords in pjsip.conf are password123/password456/password789 — fine while it's LAN-only, but public the second 8089 is forwarded. Change them before exposing the port (the doc has the exact step).
TURN_SECRET — make sure the value in /etc/turnserver.conf (static-auth-secret) matches what's set in Supabase's get-turn-credentials function secrets, or TURN auth will silently fail.
Last step, once you've verified it's reachable
Come back and I'll do the same thing I did for Supabase: eas env:set production for EXPO_PUBLIC_SIP_WEBSOCKET_URL / EXPO_PUBLIC_SIP_DOMAIN, then kick off a new build so the next TestFlight release actually has real SIP calling wired in. Don't want to push that env var and trigger a build against a server that isn't confirmed up yet — that'd just trade one "unable to reach the server" for another.