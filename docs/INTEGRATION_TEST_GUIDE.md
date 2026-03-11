# Integration Testing Guide

## Overview
This guide provides comprehensive testing procedures for all integrated features.

---

## Prerequisites

### 1. Database Setup
```bash
# Apply the complete schema
psql -h your-db-host -d your-db -U your-user -f supabase-complete-schema.sql
```

### 2. Environment Variables
```bash
EXPO_PUBLIC_SUPABASE_URL=your-project-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Storage Bucket
- Create `chat-media` bucket in Supabase Dashboard
- Set to private
- Verify RLS policies are active

---

## Test Scenarios

## 1. Handle Registry System

### Test 1.1: Handle Validation
**Steps:**
1. Navigate to Profile Setup screen
2. Try entering invalid handles:
   - `ab` (too short) ❌
   - `this_is_way_too_long_handle` (too long) ❌
   - `Alice` (uppercase) ❌
   - `_alice` (starts with underscore) ❌
   - `123user` (starts with number) ❌
   - `admin` (reserved word) ❌

**Expected:**
- Red X icon appears
- Error message displays
- Save button disabled

### Test 1.2: Handle Availability
**Steps:**
1. Enter a valid handle format: `alice123`
2. Wait 500ms for debounce

**Expected:**
- Spinner shows while checking
- Green checkmark if available
- Red X if taken, with suggestions

### Test 1.3: Handle Registration
**Steps:**
1. Enter valid, available handle
2. Fill in name
3. Click Save

**Expected:**
- Handle registered in database
- Profile updated
- Navigation back to previous screen

### Test 1.4: Handle Search
**Steps:**
1. Create search component with HandleSearchBar
2. Type partial handle: `ali`

**Expected:**
- Results show users with handles starting with `ali`
- Avatar placeholders display
- Verified badges show for verified users

---

## 2. Realtime Chat Messaging

### Test 2.1: Send Text Message
**User A Steps:**
1. Navigate to chat with User B
2. Type message: "Hello from User A"
3. Press send

**User B Expected:**
- Message appears instantly in chat
- Haptic feedback triggered
- Message shows as unread

### Test 2.2: Message Read Receipts
**User B Steps:**
1. Open chat with User A
2. View message

**User A Expected:**
- Message marked as read
- read_at timestamp updated in database

### Test 2.3: Conversation List
**Steps:**
1. Send message to User B
2. Check chats list

**Expected:**
- Conversation appears at top
- Last message displays
- Timestamp shows
- Unread count accurate

### Test 2.4: Real-time Updates
**Setup:** Two devices/users
**User A Steps:**
1. Send message to User B

**User B Expected:**
- Chat list updates instantly
- Unread count increments
- Haptic feedback triggered

---

## 3. Media Upload System

### Test 3.1: Image Upload from Gallery
**Steps:**
1. In chat, tap attach button
2. Select "Photo Library"
3. Choose image

**Expected:**
- Upload progress (if large file)
- Image appears in chat
- Message saved with media_url
- File stored in Supabase Storage

### Test 3.2: Camera Capture
**Steps:**
1. In chat, tap attach button
2. Select "Camera"
3. Take photo
4. Confirm

**Expected:**
- Photo uploads to storage
- Image displays in chat
- Other user can view image

### Test 3.3: Media Display
**Steps:**
1. Tap on image in chat

**Expected:**
- Full-screen image viewer opens
- Can zoom/pan
- Can close to return to chat

### Test 3.4: Storage Security
**Steps:**
1. Try accessing another user's media URL directly

**Expected:**
- Access denied (RLS policy)
- Only sender/receiver can access

---

## 4. WebRTC Voice Calls

### Test 4.1: Initiate Voice Call
**User A Steps:**
1. Navigate to voice call screen with User B
2. Wait for connection

**User B Expected:**
- Incoming call screen appears
- Caller information displays
- Ring tone/haptic pattern

### Test 4.2: Accept Voice Call
**User B Steps:**
1. Tap "Accept" button

**Expected:**
- Call connects
- Audio streams both ways
- Call state: connected
- Duration timer starts

### Test 4.3: Mute Audio
**User A Steps:**
1. During call, tap mute button

**User B Expected:**
- Cannot hear User A
- User A can still hear User B

**User A Steps:**
2. Tap unmute

**User B Expected:**
- Can hear User A again

### Test 4.4: End Voice Call
**User A Steps:**
1. Tap end call button

**Expected:**
- Call ends for both users
- Call summary screen shows
- Duration recorded
- Call record saved in database

---

## 5. WebRTC Video Calls

### Test 5.1: Initiate Video Call
**User A Steps:**
1. Navigate to video call screen with User B

**User B Expected:**
- Incoming call screen with "Video Call" label
- Accept/Decline options

### Test 5.2: Accept Video Call
**User B Steps:**
1. Tap "Accept"

**Expected:**
- Video streams both ways
- Self-view shows in corner
- Remote video displays full screen

### Test 5.3: Toggle Video
**User A Steps:**
1. Tap video off button

**User B Expected:**
- User A's video stops
- Placeholder shows

**User A Steps:**
2. Tap video on

**User B Expected:**
- User A's video resumes

### Test 5.4: Switch Camera
**User A Steps:**
1. Tap flip camera button

**Expected:**
- Camera switches front/back
- Video continues streaming

### Test 5.5: Video to Voice
**User A Steps:**
1. During video call, tap "Switch to Voice"

**Expected:**
- Video disabled but call continues
- Audio still works

---

## 6. Incoming Call Handling

### Test 6.1: Receive Call While Using App
**Setup:** User B is in app
**User A Steps:**
1. Initiate call to User B

**User B Expected:**
- Incoming call screen overlays current screen
- Haptic pattern starts
- Caller info displays
- Accept/Decline buttons functional

### Test 6.2: Accept Incoming Call
**User B Steps:**
1. Tap "Accept"

**Expected:**
- WebRTC connection established
- Navigate to call screen
- Call state: connected

### Test 6.3: Decline Incoming Call
**User B Steps:**
1. Tap "Decline"

**Expected:**
- Call rejected
- Database updated (status: rejected)
- User A notified of rejection
- Return to previous screen

### Test 6.4: Missed Call
**User A Steps:**
1. Initiate call to User B (who doesn't answer)
2. Wait 30 seconds
3. End call

**User B Expected:**
- Call marked as "missed" in database
- Notification (if implemented)

---

## 7. End-to-End Scenarios

### Scenario 7.1: Complete Conversation Flow
**Steps:**
1. User A searches for User B by handle
2. User A taps on User B's profile
3. User A sends text message
4. User B receives and reads message
5. User B sends image
6. User A receives and views image
7. User A initiates voice call
8. User B accepts call
9. Both users talk
10. User A ends call
11. Both see call summary

**Expected:**
- All features work seamlessly together
- No errors in console
- Data persists correctly

### Scenario 7.2: Multi-User Chat
**Setup:** 3 users (A, B, C)
**Steps:**
1. User A chats with User B
2. User A chats with User C
3. User B chats with User C
4. All send messages simultaneously

**Expected:**
- All conversations isolated
- No message cross-contamination
- Real-time updates work for all
- Unread counts accurate

### Scenario 7.3: Handle Change Flow
**Steps:**
1. User registers handle "alice"
2. Uses handle for 30 days
3. Tries to change to "alice_new"
4. System allows change
5. Handle history recorded

**Expected:**
- Old handle released
- New handle registered
- History table updated
- handle_changed_at timestamp set

---

## 8. Performance Testing

### Test 8.1: Message Latency
**Steps:**
1. User A sends message to User B
2. Measure time until User B receives

**Expected:**
- < 200ms in good network conditions
- Real-time subscription working

### Test 8.2: Call Connection Time
**Steps:**
1. User A initiates call
2. User B accepts
3. Measure time to connected state

**Expected:**
- < 3 seconds for connection
- WebRTC negotiation completes

### Test 8.3: Image Upload Speed
**Steps:**
1. Upload 1MB image
2. Measure upload time

**Expected:**
- Progress indicator shows
- < 5 seconds on average connection

### Test 8.4: Handle Search Speed
**Steps:**
1. Type 3 characters
2. Wait for results

**Expected:**
- < 300ms after debounce
- Results appear quickly

---

## 9. Error Handling

### Test 9.1: Network Disconnection During Call
**Steps:**
1. Establish call
2. Turn off Wi-Fi/data
3. Wait 10 seconds
4. Reconnect

**Expected:**
- Call drops gracefully
- Error message shows
- Can retry connection

### Test 9.2: Failed Image Upload
**Steps:**
1. Try uploading very large file (> 50MB)

**Expected:**
- Error message displays
- Fallback text sent
- No crash

### Test 9.3: Handle Already Taken
**Steps:**
1. Try registering taken handle
2. Check response

**Expected:**
- Error message shows
- Suggestions provided
- Can select suggestion

### Test 9.4: Database Connection Lost
**Steps:**
1. Simulate Supabase unavailability
2. Try sending message

**Expected:**
- Error logged to console
- User-friendly message
- App doesn't crash

---

## 10. Security Testing

### Test 10.1: RLS Policies - Messages
**Steps:**
1. User A sends message to User B
2. User C tries to query message via API

**Expected:**
- User C cannot access message
- RLS policy blocks access

### Test 10.2: RLS Policies - Storage
**Steps:**
1. User A uploads image
2. User B (not in conversation) tries accessing URL

**Expected:**
- Access denied
- 403 Forbidden error

### Test 10.3: Handle Injection
**Steps:**
1. Try registering handle with SQL: `'; DROP TABLE users; --`

**Expected:**
- Validation rejects
- No database modification

### Test 10.4: XSS in Messages
**Steps:**
1. Send message with HTML: `<script>alert('xss')</script>`

**Expected:**
- Rendered as plain text
- No script execution

---

## Automated Test Script (Optional)

### TypeScript Test Example
```typescript
// test/integration.test.ts
import { handleRegistry } from '@/lib/handle-registry';
import { storageService } from '@/lib/storage';

describe('Integration Tests', () => {
  test('Handle availability check', async () => {
    const result = await handleRegistry.checkAvailability('test_user_123');
    expect(result).toHaveProperty('available');
  });

  test('Handle registration', async () => {
    const userId = 'test-uuid';
    const result = await handleRegistry.registerHandle(userId, 'test_user_456');
    expect(result.success).toBe(true);
  });

  // Add more tests...
});
```

---

## Checklist

### Pre-Testing
- [ ] Database schema applied
- [ ] Environment variables set
- [ ] Storage bucket created
- [ ] RLS policies active
- [ ] Test users created

### Handle Registry
- [ ] Format validation works
- [ ] Availability checking works
- [ ] Registration successful
- [ ] Search functional

### Chat System
- [ ] Messages send/receive
- [ ] Real-time updates work
- [ ] Read receipts update
- [ ] Conversation list accurate

### Media System
- [ ] Image upload works
- [ ] Camera capture works
- [ ] Storage security enforced
- [ ] Files accessible to authorized users

### Call System
- [ ] Voice calls connect
- [ ] Video calls connect
- [ ] Mute/unmute works
- [ ] Camera switching works
- [ ] Calls end properly

### Incoming Calls
- [ ] Incoming call screen appears
- [ ] Accept works
- [ ] Decline works
- [ ] Caller info displays

### Performance
- [ ] Message latency acceptable
- [ ] Call connection time good
- [ ] Search responsive
- [ ] No memory leaks

### Security
- [ ] RLS policies enforce access
- [ ] Input validation prevents injection
- [ ] XSS protection active
- [ ] Authentication required

---

## Troubleshooting

### Issue: Messages not appearing
**Solution:**
- Check Supabase Realtime is enabled
- Verify RLS policies allow SELECT
- Check browser console for errors

### Issue: Calls not connecting
**Solution:**
- Verify STUN servers accessible
- Check WebRTC permissions granted
- Add TURN servers for production

### Issue: Images not uploading
**Solution:**
- Check storage bucket exists
- Verify RLS policies on storage.objects
- Check file size limits

### Issue: Handle registration fails
**Solution:**
- Check database constraints
- Verify handle format
- Check uniqueness constraint

---

## Reporting Issues

When reporting bugs, include:
1. Steps to reproduce
2. Expected behavior
3. Actual behavior
4. Console errors
5. Network logs
6. Device/browser info

---

**Status:** Ready for comprehensive testing

Last Updated: 2026-02-06
