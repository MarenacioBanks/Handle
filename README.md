# Welcome to your Fastshot app

This is an [Expo](https://expo.dev) project created with [Fastshot](https://fastshot.ai), an AI-powered mobile development platform that helps you build React Native apps faster.

## Running locally:

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

## Need help?

Have questions or want to iterate on your app? Head back to [Fastshot](https://fastshot.ai) to continue chatting with our AI agents. They can help you:

- Add new features and screens
- Debug issues and fix bugs
- Refactor and improve your code
- Integrate APIs and third-party libraries

## Learn more
# Handle

**One @handle for voice, video, chat and email. No phone number needed.**

Handle is a communications app for iOS, Android and the web. You claim a single username, and people use it to call, message, ping or email you. Behind the scenes, each handle resolves to real endpoints: a WebRTC or SIP address for calls, a realtime channel for chat, and an email alias.

[Project page](https://marenacio.com/handle/) · [Architecture](docs/ARCHITECTURE.md) · [Setup guide](docs/SETUP_GUIDE.md)

> **Status:** in active development. See [What works today](#what-works-today) for what is finished and what isn't.

## What works today

| Area | In the code now | Not finished yet |
|---|---|---|
| **Identity** | Email sign-up and login, handle validation, availability checks and suggestions | Social (OAuth) login, linking outside accounts through OAuth |
| **Voice and video** | One-to-one WebRTC calls, SIP calls through Asterisk, mute, incoming-call screen, call history | Call transfer, background blur, spatial audio |
| **Group calls** | Mesh rooms for up to 6 people, at the `/group-call` route | A link to it from the main screens, larger rooms (these need a media server) |
| **Chat** | Realtime messages, typing indicators, read receipts, image sharing | Voice messages |
| **Email** | Inbox, threads and replies through Supabase Edge Functions | |
| **Pings and feed** | Realtime pings and a social feed | Comments on posts (sample data) |
| **AI** | Smart replies, call summaries and action items | Email summaries, weekly reports (sample data) |
| **Browser only** | Screen sharing, live call transcription, call recording | Native versions of all three. Voice call recordings capture only your own side so far |
| **Privacy and routing** | Screens for the privacy firewall, smart routing and security settings | Saving and enforcing those settings |

## How it works

```text
            @yourname
                │
        Handle resolver ──► Supabase (users, presence)
                │
   ┌────────────┼──────────────┬───────────────┐
 Calls         Chat          Pings           Email
 WebRTC /     Supabase      Supabase      Edge Functions
 SIP /        Realtime      Realtime        + Resend
 Agora (web)
```

Calls choose their route automatically:

1. **SIP**, through Asterisk, when you dial a SIP address.
2. **Agora**, on the web, when an Agora app ID is configured.
3. **Peer-to-peer WebRTC** for everything else, signaled over Supabase Realtime, with STUN and TURN for difficult networks.

WebRTC media is encrypted in transit (DTLS-SRTP). Chat messages are protected by database access rules but are not end-to-end encrypted.

## Built with

- **App:** Expo 54, React Native 0.81, React 19, Expo Router, TypeScript
- **Backend:** Supabase (Postgres, Auth, Realtime, Storage, Edge Functions)
- **Calling:** `react-native-webrtc`, SIP.js, Asterisk, coturn, Agora Web SDK
- **Email:** Resend
- **AI:** Newell, through `@fastshot/ai`

## Getting started

### You'll need

- Node.js 20.19.4 or newer
- A [Supabase](https://supabase.com) project
- Xcode or Android Studio for mobile builds. Calling uses native modules, so **Expo Go isn't enough**.
- Docker, only if you want to run the Asterisk test server

### 1. Install

```bash
git clone https://github.com/MarenacioBanks/Handle.git
cd Handle
npm ci
cp .env.example .env
```

### 2. Configure

Fill in `.env`:

| Variable | Needed for |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Accounts, chat, pings, feed and call signaling |
| `EXPO_PUBLIC_NEWELL_API_URL` | AI features |
| `EXPO_PUBLIC_SIP_WEBSOCKET_URL`, `EXPO_PUBLIC_SIP_DOMAIN` | SIP calls |
| `EXPO_PUBLIC_SIP_STUN_SERVERS`, `EXPO_PUBLIC_SIP_TURN_URL` | Calls across strict networks |
| `EXPO_PUBLIC_AGORA_APP_ID` | Agora calls on the web |

Only the two Supabase values matter to begin with. Without them the app opens in **Local Prototype Mode**, where you can look around but not sign in or connect.

`EXPO_PUBLIC_` values are built into the app and visible to anyone who has it, so never put a secret in one.

### 3. Set up the backend

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npx supabase functions deploy
```

Then set these as Edge Function secrets in the Supabase dashboard, not in `.env`:

| Secret | Used for |
|---|---|
| `RESEND_API_KEY`, `RESEND_FROM` | Sending email |
| `INBOUND_EMAIL_WEBHOOK_SECRET` | Verifying inbound email |
| `TURN_SECRET`, `TURN_HOST` | Issuing short-lived TURN credentials |

### 4. Run

```bash
npx expo start --web    # browser
npm run ios             # iOS development build
npm run android         # Android development build
```

`npm start` and the `npm run dev` scripts also launch a local Supabase stack, which needs Docker. Use `npx expo start` with a hosted project.

### Optional: test SIP calls

```bash
docker compose -f docker-compose.asterisk.yml up -d
```

This starts Asterisk at `ws://localhost:8088/ws` with three test extensions. Their passwords are public samples, so **change them before exposing the server to the internet**. See the [SIP quick start](docs/SIP_QUICK_START.md).

## Project layout

```text
app/               Screens and routes (Expo Router)
components/        Shared UI, including chat, AI and network status
hooks/             Realtime data: messages, pings, feed, mailbox, calls
lib/               Calling, SIP, handle resolution, storage, Supabase client
supabase/          Database migrations and Edge Functions
asterisk-config/   SIP server configuration
docs/              Architecture, setup and testing guides
```

## Roadmap

- [ ] Social login and account linking
- [ ] Voice messages
- [ ] Saved, enforced privacy and routing rules
- [ ] Call transfer and calls to regular phone numbers
- [ ] Larger group calls through a media server
- [ ] Native recording and transcription

## Author

Built by **Marenacio Banks** · [marenacio.com](https://marenacio.com) · [@MarenacioBanks](https://github.com/MarenacioBanks)

