# YUVATHA AP – Real-Time & Mobile Client Integration Guide

## 1. Socket.io Real-Time Connection (React Native & PWA)

The backend exposes Socket.io on the same host/port as the REST API (`ws://localhost:5000` / `https://api.yuvatha.ap.gov.in`) with **JWT handshake authentication**.

### Rooms Joined Automatically on Connection

- `user:<userId>` — Personal notifications (`notification:new`)
- `role:<role>` — Role broadcast room (`youth`, `itda_admin`, `state_admin`, `super_admin`)
- `itda:<itdaId>` — Users belonging to that ITDA
- `itda:<itdaId>:admins` — ITDA-scoped admin dashboard counters (`itda_admin` only)
- `admins:state` — State-wide dashboard counters (`state_admin`, `super_admin`)

### React Native / PWA Client Example (`socket.io-client`)

```javascript
import { io } from 'socket.io-client';

export function createYuvathaSocket(accessToken) {
  const socket = io('https://api.yuvatha.ap.gov.in', {
    transports: ['websocket', 'polling'],
    auth: { token: accessToken }, // or headers: { Authorization: `Bearer ${accessToken}` }
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  socket.on('socket:ready', ({ userId, role, itdaId, rooms }) => {
    console.log('Connected to YUVATHA AP realtime:', { userId, role, itdaId, rooms });
  });

  // Youth: instant notification when a matching opportunity is published
  socket.on('notification:new', (payload) => {
    // payload: { id, opportunityId, kind, title: { en, te }, body: { en, te }, data, createdAt }
    console.log('New eligible opportunity:', payload);
  });

  // Admin dashboards: live counters on opportunity publish/reminders
  socket.on('dashboard:counters', (payload) => {
    // payload: { event, opportunityId, title, itda, counters: { eligibleYouth, inAppCreated, jobsQueued, realtimeDelivered }, timestamp }
    console.log('Live dashboard counters:', payload);
  });

  socket.on('connect_error', (err) => {
    console.warn('Socket auth/connection error:', err.message);
  });

  return socket;
}
```

---

## 2. Mobile FCM Push Notifications & Token Lifecycle

1. **Register Device Token** after login or FCM token refresh:
   ```http
   POST /api/v1/notifications/device-tokens
   Authorization: Bearer <ACCESS_JWT>
   Content-Type: application/json

   { "token": "<FCM_DEVICE_TOKEN>" }
   ```
2. **Remove Device Token** on logout:
   ```http
   DELETE /api/v1/notifications/device-tokens
   Authorization: Bearer <ACCESS_JWT>
   Content-Type: application/json

   { "token": "<FCM_DEVICE_TOKEN>" }
   ```
3. **Automatic Stale Token Cleanup**: Whenever FCM reports `messaging/registration-token-not-registered` or `messaging/invalid-registration-token`, the queue worker automatically strips invalid tokens from `User.deviceTokens`.

---

## 3. Mobile-Ready REST API Conventions

- **Response Compression**: All JSON responses support `gzip` via `Accept-Encoding: gzip`.
- **ETag / Conditional Caching**:
  - Public master dropdowns (`/api/v1/districts`, `/api/v1/itdas`, `/api/v1/mandals`, `/api/v1/villages`) include `ETag` and `Cache-Control: public, max-age=300, stale-while-revalidate=30`.
  - Public opportunity lists (`/api/v1/opportunities`) include `ETag` and `Cache-Control: public, max-age=60`.
  - Send `If-None-Match: <etag>` on mobile/PWA clients to receive lightweight `304 Not Modified` responses when data has not changed.
  - Private notification endpoints include `Cache-Control: no-store`.
- **Pagination**: All list endpoints accept `?page=1&limit=20&sortBy=...&sortOrder=asc|desc`.
- **Bilingual Content**: Localized objects return `{ en, te }` so mobile/PWA apps render Telugu (`te`) or English (`en`) offline-ready without extra round trips.
