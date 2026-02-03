# Handle App - Architecture Overview

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         HANDLE APP                              │
│                   Unified Communication Hub                      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                            │
├─────────────────────────────────────────────────────────────────┤
│  Authentication Screens          Main App Screens               │
│  ├── Login (network animation)   ├── Command Center (dashboard)│
│  ├── Signup                      ├── Chats (messages list)     │
│  └── Onboarding                  ├── Ping (notifications)      │
│      ├── Handle Claiming         ├── Feed (social stream)      │
│      └── Service Linking         └── Profile                   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                    BUSINESS LOGIC LAYER                          │
├─────────────────────────────────────────────────────────────────┤
│  Custom Hooks (Real-time)        Components                     │
│  ├── useMessages()               ├── EmailSummaryCard (AI)     │
│  ├── usePings()                  └── (More components...)      │
│  └── useFeed()                                                  │
│                                                                  │
│  Authentication                   AI Services                   │
│  └── @fastshot/auth              └── @fastshot/ai (Newell)     │
│      (OAuth + Email/Password)        ├── Smart Replies         │
│                                      └── Email TL;DR           │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                     DATA ACCESS LAYER                            │
├─────────────────────────────────────────────────────────────────┤
│  Supabase Client                                                │
│  ├── Auth (supabase.auth)                                       │
│  ├── Database (supabase.from())                                 │
│  └── Realtime (supabase.channel())                             │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND SERVICES                              │
├─────────────────────────────────────────────────────────────────┤
│  Supabase (PostgreSQL)           Newell AI                      │
│  ├── users                       ├── Text Generation API       │
│  ├── messages (realtime)         └── Context-aware responses   │
│  ├── pings (realtime)                                           │
│  ├── service_connections                                        │
│  ├── feed_items (realtime)                                      │
│  └── RLS Policies                                               │
│                                                                  │
│  Auth Broker                                                    │
│  └── OAuth flow handling                                        │
└─────────────────────────────────────────────────────────────────┘
```

## 📊 Data Flow

### 1. Authentication Flow
```
User → Login Screen → @fastshot/auth → Supabase Auth → Auth Broker
                                              ↓
User Profile Created (trigger) → users table → Onboarding Flow
                                              ↓
Handle Claimed → Service Linking → Command Center Dashboard
```

### 2. Real-time Message Flow
```
User A sends message → supabase.from('messages').insert()
                              ↓
                    Database writes message
                              ↓
           Realtime subscription triggers (postgres_changes)
                              ↓
          useMessages() hook receives update
                              ↓
           User B's screen updates instantly
                              ↓
           Haptic feedback plays
```

### 3. AI Smart Reply Flow
```
Message received → useTextGeneration() hook
                              ↓
           Newell AI API (context: last message)
                              ↓
           3 reply suggestions generated (1-2s)
                              ↓
           Smart reply chips displayed
                              ↓
           User taps chip → input filled → can edit → send
```

### 4. Ping Notification Flow
```
User A sends ping → supabase.from('pings').insert()
                              ↓
                    Database writes ping
                              ↓
           Realtime subscription triggers
                              ↓
           usePings() hook receives update
                              ↓
           User B's Command Center updates
                              ↓
           Strong haptic feedback (success notification)
                              ↓
           Pulse animation on avatar
```

## 🔐 Security Architecture

### Row Level Security (RLS)
```
┌─────────────────────────────────────────┐
│  Every database query checks:           │
│  ├── Is user authenticated?             │
│  ├── Does user have permission?         │
│  └── Filter results to user's scope     │
└─────────────────────────────────────────┘

Example: Messages table
- SELECT: WHERE auth.uid() = sender_id OR auth.uid() = receiver_id
- INSERT: WITH CHECK auth.uid() = sender_id
- UPDATE: USING auth.uid() = receiver_id (for read receipts)
```

### Authentication Flow
```
User credentials → @fastshot/auth (client)
                              ↓
                   Auth Broker (OAuth)
                              ↓
                   Supabase Auth
                              ↓
                   JWT Token issued
                              ↓
           Token stored in AsyncStorage
                              ↓
           Auto-refresh on app resume
```

## 🎨 UI/UX Architecture

### Component Hierarchy
```
RootLayout (SafeAreaProvider)
└── AuthProvider (@fastshot/auth)
    ├── (auth) group
    │   ├── Login Screen
    │   │   └── Network animation pulses
    │   ├── Signup Screen
    │   └── Onboarding Screen
    │       ├── Step 1: Handle claiming
    │       ├── Step 2: Service linking
    │       └── Step 3: Completion
    └── (tabs) group (protected)
        ├── Command Center
        │   ├── Latest Ping (pulse animation)
        │   ├── Email Activity (AI summaries)
        │   ├── Recent Activity
        │   └── Handle Stream
        ├── Chats
        │   └── Chat Detail
        │       ├── Messages (real-time)
        │       └── Smart Replies (AI)
        ├── Ping
        ├── Feed (real-time)
        └── Profile
```

### Animation System
```
Pulse Animation (avatars)
└── Animated.Value(1) → 1.1 → 1 (loop)
    └── Transform: scale

Network Animation (onboarding)
└── Multiple Animated.Values (staggered)
    └── Opacity: 0 → 1 → 0
    └── Transform: scale 1 → 2

Connection Lines (service linking)
└── Animated.Value(0) → 1
    └── Transform: scaleX
    └── Opacity interpolation
```

## 🔄 State Management

### Global State
- **Auth State**: Managed by @fastshot/auth context
  - user, session, isAuthenticated, isLoading

### Local State (Hooks)
- **useMessages**: messages[], isLoading, error, sendMessage(), markAsRead()
- **usePings**: pings[], isLoading, error, sendPing(), markAsRead()
- **useFeed**: feedItems[], isLoading, error, createPost(), likePost()

### Real-time Subscriptions
```
Component Mount
    ↓
Hook initializes
    ↓
Fetch initial data (async)
    ↓
Subscribe to channel
    ↓
Listen for postgres_changes
    ↓
Update local state on changes
    ↓
Component Unmount
    ↓
Unsubscribe from channel
```

## 📱 Screen Flow

### First Time User
```
App Launch → index.tsx → Redirect to Login
                             ↓
              Login/Signup (auth screens)
                             ↓
              Onboarding Flow (3 steps)
                             ↓
              Command Center (main app)
```

### Returning User
```
App Launch → index.tsx → Check auth status
                             ↓
                    Authenticated?
                    ↙         ↘
                 Yes          No
                  ↓            ↓
         Command Center     Login Screen
```

## 🚀 Performance Optimizations

### Database
- **Indexes** on foreign keys and timestamps
- **RLS policies** filter at database level (fast)
- **Realtime subscriptions** use websockets (efficient)

### Client
- **Lazy loading** feed items (limit 20)
- **Optimistic updates** for instant UI
- **Debounced search** (500ms) for handle checking
- **Automatic cleanup** of subscriptions

### AI
- **Smart reply caching** potential (not implemented yet)
- **Loading states** prevent duplicate requests
- **Error handling** with fallbacks

## 🔌 External Integrations

### Newell AI (@fastshot/ai)
- **Endpoint**: https://newell.fastshot.ai
- **Authentication**: Project ID from env
- **Services Used**:
  - Text Generation (smart replies, TL;DR)
  - Future: Image analysis, generation, audio transcription

### Supabase
- **Services Used**:
  - PostgreSQL (database)
  - Auth (user management)
  - Realtime (websocket subscriptions)
- **Not Used** (yet):
  - Storage (for file uploads)
  - Edge Functions (serverless)

### Auth Broker (@fastshot/auth)
- **Endpoint**: https://oauth.fastshot.ai
- **Purpose**: Handle OAuth flows (Google, Apple)
- **Flow**: Redirect → Broker → Callback → Token

## 📊 Database Schema

```sql
users (auth-linked)
├── id (UUID, PK, FK to auth.users)
├── handle (TEXT, UNIQUE) ← User's @handle
├── full_name (TEXT)
├── avatar_url (TEXT, nullable)
└── created_at (TIMESTAMPTZ)

messages (realtime-enabled)
├── id (UUID, PK)
├── sender_id (UUID, FK users)
├── receiver_id (UUID, FK users)
├── content (TEXT)
├── read_at (TIMESTAMPTZ, nullable)
└── created_at (TIMESTAMPTZ)

pings (realtime-enabled)
├── id (UUID, PK)
├── from_user_id (UUID, FK users)
├── to_user_id (UUID, FK users)
├── message (TEXT)
├── read_at (TIMESTAMPTZ, nullable)
└── created_at (TIMESTAMPTZ)

service_connections
├── id (UUID, PK)
├── user_id (UUID, FK users)
├── service_type (ENUM: email, social_media)
├── service_identifier (TEXT) ← email or social handle
└── connected_at (TIMESTAMPTZ)

feed_items (realtime-enabled)
├── id (UUID, PK)
├── user_id (UUID, FK users)
├── content (TEXT)
├── media_url (TEXT, nullable)
├── likes_count (INTEGER, default 0)
└── created_at (TIMESTAMPTZ)
```

## 🎯 Key Design Decisions

1. **Real-time by Default**: All core features use Supabase realtime for instant updates
2. **AI Enhancement**: Newell AI integrated for smart replies and summaries (not optional)
3. **Graceful Degradation**: App works with mock data before Supabase connection
4. **Premium UX**: Glassmorphism, animations, and haptics throughout
5. **Security First**: RLS policies on all tables, no service key in client
6. **TypeScript Strict**: Full type safety with Database type generation
7. **Expo Router**: File-based routing for clean navigation structure

---

This architecture provides a solid foundation for a premium, real-time communication app with AI-powered features. All layers are designed for scalability, security, and excellent user experience.
