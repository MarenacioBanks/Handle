# Identity & Onboarding System - Feature Map

## 🗺️ Visual Navigation

```
┌─────────────────────────────────────────────────────────────┐
│                      COMMAND CENTER                          │
│                    (Main Application)                        │
└────────────────┬────────────────────────────────────────────┘
                 │
    ┌────────────┴────────────┐
    │    Profile Screen       │
    │  (Entry Point)          │
    └─┬───────────┬──────────┬┘
      │           │          │
      ▼           ▼          ▼
┌─────────┐ ┌─────────┐ ┌─────────────┐
│Identity │ │Service  │ │Security &   │
│Hub      │ │Status   │ │Privacy      │
└─────────┘ └─────────┘ └─────────────┘
```

---

## 📱 Screen Flow

### 1. Onboarding Flow
```
App Launch (First Time)
    ↓
┌──────────────────┐
│ Onboarding       │
│ Step 1: Handle   │  ← Real-time validation
└────────┬─────────┘
         ↓
┌──────────────────┐
│ Step 2: Services │  ← Link email/social
└────────┬─────────┘
         ↓
┌──────────────────┐
│ Step 3: Complete │  ← Success animation
└────────┬─────────┘
         ↓
   Main App (Tabs)
```

### 2. Identity Hub Flow
```
Profile Screen
    ↓
Identity Hub
    ├── Identity Card (QR Code)
    ├── AI Background Generator
    │   ├── Glassmorphism
    │   ├── Neon Cyber
    │   ├── Minimalist Slate
    │   ├── Abstract Waves
    │   └── Cosmic Gradient
    └── Handle Management
        ├── Current Handle
        ├── Claim Date
        └── Security Level
```

### 3. Service Status Flow
```
Profile Screen
    ↓
Service Status Center
    ├── System Health Overview
    │   ├── Active Services
    │   ├── Needs Attention
    │   └── Total Services
    ├── Service List
    │   ├── Gmail (Active)
    │   ├── Twitter (Active)
    │   ├── LinkedIn (Needs Re-auth)
    │   └── Outlook (Disconnected)
    └── Add New Service
```

### 4. Security Settings Flow
```
Profile Screen
    ↓
Security Settings
    ├── Privacy Mode
    │   └── Ghost Mode Toggle
    ├── Ping Protocols
    │   ├── All Users
    │   ├── Connections Only
    │   └── Priority List
    ├── Authentication
    │   ├── Biometric Login
    │   └── Two-Factor Auth
    ├── Profile Settings
    │   ├── Public Profile
    │   └── Blocked Users
    └── Data & Privacy
        ├── Privacy Policy
        ├── Download Data
        └── Delete Account
```

---

## 🔧 Component Hierarchy

### Identity Card Component
```
<IdentityCard>
  ├── Background Layer
  │   └── [Generated AI Image or Default]
  ├── Glassmorphism Overlay
  │   ├── Header
  │   │   ├── Logo ("HANDLE")
  │   │   └── <VerifiedBadge>
  │   ├── Profile Section
  │   │   ├── Avatar
  │   │   ├── Handle (@username)
  │   │   ├── Full Name
  │   │   └── Subtitle
  │   ├── QR Code Section
  │   │   ├── <QRCode>
  │   │   └── "Scan to Connect" Label
  │   └── Footer Actions
  │       ├── Customize BG Button
  │       └── Share Button
  └── Border Glow Effect
```

### Service Card Component
```
<ServiceCard>
  ├── Service Icon
  │   └── [Color-coded by status]
  ├── Service Info
  │   ├── Service Name
  │   ├── Service Type Badge
  │   ├── Identifier (email/handle)
  │   └── Last Sync Time
  ├── <StatusIndicator>
  │   └── [Pulsing dot if active]
  └── Action Arrow
```

### Status Indicator Component
```
<StatusIndicator>
  ├── Dot Container
  │   ├── Pulse Animation (if active)
  │   └── Status Dot
  │       └── [Cyan/Amber/Gray]
  └── Label (optional)
```

---

## 📊 Data Flow

### Real-Time Subscriptions
```
┌─────────────────────────────────────────────┐
│          Supabase Realtime                  │
└────┬──────────┬──────────┬────────────┬─────┘
     │          │          │            │
     ▼          ▼          ▼            ▼
┌────────┐ ┌────────┐ ┌────────┐ ┌─────────┐
│Messages│ │Pings   │ │Feed    │ │Services │
│Hook    │ │Hook    │ │Hook    │ │Hook     │
└────┬───┘ └───┬────┘ └───┬────┘ └────┬────┘
     │         │          │           │
     └─────────┴──────────┴───────────┘
                    │
                    ▼
            UI Auto-Updates
            + Haptic Feedback
```

### User Profile Updates
```
User Action (Ghost Mode Toggle)
    ↓
useUser.updateUser()
    ↓
Supabase Update
    ↓
Optimistic UI Update
    ↓
Real-time Subscription Confirms
    ↓
Haptic Feedback
```

### Service Connection Flow
```
User Clicks "Connect Service"
    ↓
OAuth Flow (External)
    ↓
Store Token + Credentials
    ↓
useServiceConnections.connectService()
    ↓
Supabase Insert
    ↓
Real-time Subscription Updates UI
    ↓
Status Changes to "Active"
    ↓
Pulsing Cyan Dot Appears
```

---

## 🎨 Animation Flow

### Onboarding Animations
```
Progress Bar
├── 0% → 33% (Step 1: Handle)
├── 33% → 66% (Step 2: Services)
└── 66% → 100% (Step 3: Complete)

Connection Animation
├── Line appears from left
├── Expands across screen
└── Triggers next step

Pulse Animation (Continuous)
├── Scale 1.0 → 1.1
└── Scale 1.1 → 1.0
```

### Status Indicator Animations
```
Active State:
├── Pulse outer circle (opacity 0.3)
│   ├── Scale 1.0 → 1.3
│   └── Scale 1.3 → 1.0
└── Solid inner dot (cyan)

Needs Re-auth:
└── Solid dot (amber, no pulse)

Disconnected:
└── Solid dot (gray, no pulse)
```

### Identity Card Animations
```
Background Shimmer
├── Translate X: -300 → 300
├── Duration: 2s
└── Loop: Infinite

Verified Badge
├── Scale: 1.0 → 1.2 → 1.0
├── Duration: 1s per cycle
└── Loop: Infinite
```

---

## 🎯 State Management

### User State
```typescript
{
  user: User | null
  isLoading: boolean
  error: Error | null
  updateUser: (updates) => Promise<void>
}
```

### Service State
```typescript
{
  services: ServiceConnection[]
  isLoading: boolean
  error: Error | null
  connectService: (type, name, identifier) => Promise<void>
  disconnectService: (id) => Promise<void>
  updateServiceStatus: (id, status) => Promise<void>
}
```

### Message State
```typescript
{
  messages: Message[]
  isLoading: boolean
  error: Error | null
  sendMessage: (content) => Promise<void>
  markAsRead: (id) => Promise<void>
}
```

---

## 🔄 Lifecycle Hooks

### Component Mount
```
useEffect on mount
    ↓
Fetch Initial Data
    ↓
Subscribe to Real-time
    ↓
Start Animations

Component Unmount
    ↓
Unsubscribe from Real-time
    ↓
Cleanup Animations
```

### Real-Time Updates
```
Database Change
    ↓
Supabase Realtime Event
    ↓
Hook Receives Payload
    ↓
State Update
    ↓
React Re-render
    ↓
Haptic Feedback (if applicable)
```

---

## 🎨 Theme System

### Color Usage Map
```
Background (#0F172A)
├── Main app background
└── Card backgrounds (with opacity)

Surface (#1E293B)
├── Card containers
└── Input fields

Primary (#06B6D4 - Cyan)
├── Active status dots
├── Primary buttons
├── Links
├── Icons
├── Verified badges
└── Border glows

Success (#10B981 - Green)
├── Success messages
└── Connected states

Warning (#F59E0B - Amber)
├── Needs re-auth status
└── Warning messages

Error (#EF4444 - Red)
├── Error messages
└── Destructive actions
```

---

## 📦 Module Dependencies

```
App Level
├── expo-router (Navigation)
├── @supabase/supabase-js (Backend)
├── expo-blur (Glassmorphism)
└── expo-haptics (Feedback)

Component Level
├── react-native-qrcode-svg (QR Codes)
├── react-native-svg (Graphics)
└── @expo/vector-icons (Icons)

Hook Level
├── @supabase/supabase-js (Real-time)
└── react (State Management)
```

---

## 🗄️ Database Schema Map

```
users
├── id (UUID, PK)
├── handle (TEXT, UNIQUE)
├── full_name (TEXT)
├── avatar_url (TEXT)
├── qr_background_url (TEXT)
├── verified (BOOLEAN)
├── ghost_mode (BOOLEAN)
├── ping_level (TEXT)
├── biometric_enabled (BOOLEAN)
└── created_at (TIMESTAMP)

service_connections
├── id (UUID, PK)
├── user_id (UUID, FK → users)
├── service_type (TEXT)
├── service_name (TEXT)
├── service_identifier (TEXT)
├── status (TEXT)
├── last_sync (TIMESTAMP)
└── connected_at (TIMESTAMP)

messages
├── id (UUID, PK)
├── sender_id (UUID, FK → users)
├── receiver_id (UUID, FK → users)
├── content (TEXT)
├── read_at (TIMESTAMP)
└── created_at (TIMESTAMP)

pings
├── id (UUID, PK)
├── from_user_id (UUID, FK → users)
├── to_user_id (UUID, FK → users)
├── message (TEXT)
├── read_at (TIMESTAMP)
└── created_at (TIMESTAMP)

feed_items
├── id (UUID, PK)
├── user_id (UUID, FK → users)
├── content (TEXT)
├── media_url (TEXT)
├── likes_count (INTEGER)
└── created_at (TIMESTAMP)
```

---

## 🚀 Feature Checklist

### Implemented ✅
- [x] Cinematic onboarding flow
- [x] Real-time handle validation
- [x] Identity Hub with QR code
- [x] AI background generator UI
- [x] Service Status dashboard
- [x] Live status indicators
- [x] Security settings interface
- [x] Ghost Mode
- [x] Ping Level controls
- [x] Verified badge system
- [x] Glassmorphism effects
- [x] Haptic feedback
- [x] Real-time subscriptions
- [x] Custom hooks
- [x] TypeScript types

### Pending Integration ⚠️
- [ ] AI image generation (Replicate)
- [ ] OAuth service flows
- [ ] Biometric authentication
- [ ] Two-factor authentication
- [ ] Token refresh logic
- [ ] Background sync

---

This feature map provides a visual overview of the entire Identity & Onboarding system architecture, data flow, and implementation details.
