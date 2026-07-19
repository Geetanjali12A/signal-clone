# Signal Clone — Secure Messaging Platform

A functional clone of Signal Messenger built for the Scaler SDE Fullstack Assignment. Supports mocked phone-number authentication, one-on-one and group messaging in real time, read receipts, typing indicators, and message persistence.

> Encryption is simulated/mocked, as permitted by the assignment brief — this project focuses on recreating Signal's UX and real-time messaging architecture, not real cryptographic protocols.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS |
| Backend | FastAPI (Python) |
| Database | SQLite, accessed via SQLAlchemy ORM |
| Real-time | Native WebSockets (FastAPI's built-in WebSocket support) |
| Auth | JWT (via `python-jose`), mocked OTP flow |

---

## Project Structure

```
signal-clone/
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app entrypoint, router registration
│   │   ├── database.py           # SQLAlchemy engine/session config
│   │   ├── models.py             # ORM models (User, Conversation, Message, etc.)
│   │   ├── schemas.py            # Pydantic request/response schemas
│   │   ├── auth.py               # JWT helpers
│   │   ├── seed.py               # Seed script — populates sample data
│   │   ├── websocket_manager.py  # Tracks active WebSocket connections per user
│   │   └── routers/
│   │       ├── auth.py           # /auth/* — OTP login, onboarding
│   │       ├── contacts.py       # /contacts/* — contact list & search
│   │       ├── conversations.py  # /conversations/* — direct & group chats
│   │       ├── messages.py       # REST fallback message endpoints
│   │       └── ws.py             # /ws — the real-time WebSocket endpoint
│   └── requirements.txt
└── frontend/
    ├── src/app/
    │   ├── page.tsx               # Home — sidebar + chat pane
    │   ├── login/page.tsx          # Phone number → OTP login
    │   ├── onboard/page.tsx        # Set display name & avatar
    │   ├── lib/
    │   │   ├── api.ts               # REST API client
    │   │   └── socket.ts            # WebSocket client singleton
    │   ├── context/
    │   │   ├── AuthContext.tsx      # Global auth state
    │   │   └── ProtectedRoute.tsx   # Auth-gated route wrapper
    │   └── components/
    │       ├── ChatWindow.tsx        # Message list + input + live updates
    │       ├── NewChatModal.tsx      # Search users, start direct chat
    │       ├── NewGroupModal.tsx     # Create group (members + name)
    │       └── GroupInfoModal.tsx    # View/add/remove group members
    └── package.json
```

---

## Setup Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+
- npm

### 1. Backend setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
```

### 2. Seed the database (recommended)

Populates 5 sample users, direct conversations with message history, and a sample group — so the app is usable immediately without manual setup.

```bash
python -m app.seed
```

This wipes and recreates the database. Sample login numbers are printed to the console after seeding, e.g.:

```
Aarav Sharma    -> 9000000001
Priya Nair      -> 9000000002
Rohan Mehta     -> 9000000003
Sneha Iyer      -> 9000000004
Karan Verma     -> 9000000005
```

### 3. Run the backend

```bash
uvicorn app.main:app --reload --port 8000
```

API docs available at `http://localhost:8000/docs`.

### 4. Frontend setup

In a separate terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file inside `frontend/`:

```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

### 5. Run the frontend

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 6. Logging in

Since OTP verification is mocked, there's no real SMS sent. On the login screen:
1. Enter any phone number (or one of the seeded numbers above)
2. The app will display the OTP directly on screen in dev mode
3. Enter that OTP to log in

---

## Architecture Overview

### Authentication flow
Phone-number-based login with a mocked OTP (returned directly in the API response rather than sent via SMS, per assignment guidance). On successful verification, the backend issues a JWT access token. The frontend stores this token in `localStorage` and attaches it as a `Bearer` token on every subsequent REST request and on the WebSocket connection query string.

### Real-time messaging
A single persistent WebSocket connection (`/ws?token=<JWT>`) is opened per logged-in user. All chat-critical events flow through this socket rather than polling:

| Event (client → server) | Purpose |
|---|---|
| `message:send` | Send a new message to a conversation |
| `message:read` | Mark a conversation as read, updates read receipts |
| `typing:start` / `typing:stop` | Broadcast typing state to other participants |

| Event (server → client) | Purpose |
|---|---|
| `message:new` | A new message arrived in a conversation you're part of |
| `message:ack` | Confirms your own sent message was persisted |
| `message:read` | Someone read your message — updates checkmarks |
| `typing:start` / `typing:stop` | Another participant is/isn't typing |
| `presence:update` | A contact came online/offline |

REST endpoints exist for initial data loading (conversation list, message history) and as a fallback where a WebSocket round-trip isn't necessary (e.g. fetching past messages on page load). All real-time state changes (new messages, read receipts, typing) flow exclusively through the WebSocket to avoid duplicate code paths between "save to DB" and "notify clients."

### Frontend state management
- `AuthContext` holds the current user and manages the WebSocket lifecycle (connects on login, disconnects on logout).
- `ChatWindow` subscribes to the shared WebSocket manager and filters incoming events by `conversation_id`, so only the currently open conversation reacts to a given event — no unnecessary re-renders across unrelated chats.
- Conversation list and chat window are decoupled: the list is refreshed via REST after any group/conversation-altering action (new chat, new group, member added/removed) rather than trying to keep it in perfect real-time sync with every socket event.

---

## Database Schema

All primary keys are 24-character hex strings (`secrets.token_hex(12)`), not auto-incrementing integers, to avoid exposing sequential IDs and to simplify merging/seeding data.

### `users`
| Column | Type | Notes |
|---|---|---|
| id | String (PK) | |
| phone_number | String, unique, nullable | |
| username | String, unique, nullable | |
| display_name | String | |
| about | String | Status text, defaults to "Available" |
| avatar_color | String | Hex color used for the initials avatar |
| is_onboarded | Boolean | |
| is_online | Boolean | |
| last_seen | DateTime | |
| created_at | DateTime | |

### `contacts`
| Column | Type | Notes |
|---|---|---|
| id | String (PK) | |
| owner_id | FK → users.id | |
| contact_user_id | FK → users.id | |
| nickname | String, nullable | |
| created_at | DateTime | |

Unique constraint on `(owner_id, contact_user_id)`.

### `conversations`
| Column | Type | Notes |
|---|---|---|
| id | String (PK) | |
| type | Enum(`direct`, `group`) | |
| name | String, nullable | Group name only |
| avatar_color | String | |
| created_by | FK → users.id | |
| created_at | DateTime | |
| last_message_at | DateTime | Used to sort the conversation list |

### `conversation_participants`
| Column | Type | Notes |
|---|---|---|
| id | String (PK) | |
| conversation_id | FK → conversations.id | |
| user_id | FK → users.id | |
| is_admin | Boolean | Group admin flag |
| joined_at | DateTime | |
| last_read_message_id | FK → messages.id, nullable | Drives read-receipt state |
| last_read_at | DateTime, nullable | |

Unique constraint on `(conversation_id, user_id)` — a user can only be in a given conversation once.

### `messages`
| Column | Type | Notes |
|---|---|---|
| id | String (PK) | |
| conversation_id | FK → conversations.id | |
| sender_id | FK → users.id | |
| content | Text | |
| reply_to_id | FK → messages.id, nullable | For quoted replies (schema supports it) |
| status | Enum(`sending`, `sent`, `delivered`, `read`) | |
| is_deleted | Boolean | Soft delete flag |
| created_at | DateTime, indexed | |

### Entity relationships
```
User 1---* Contact *---1 User
User 1---* ConversationParticipant *---1 Conversation
Conversation 1---* Message *---1 User (sender)
Message 1---* Message (self-referencing, via reply_to_id)
```

A conversation's participant list determines who receives real-time events for it — every WebSocket broadcast for a conversation looks up `ConversationParticipant` rows to know who to notify.

---

## API Overview

Full interactive documentation is available at `/docs` (Swagger UI) once the backend is running. Summary:

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/request-otp` | Request a mocked OTP for a phone number |
| POST | `/auth/verify-otp` | Verify OTP, receive JWT access token |
| POST | `/auth/onboard` | Set display name and avatar color |
| GET | `/auth/me` | Get current authenticated user |

### Contacts
| Method | Endpoint | Description |
|---|---|---|
| GET | `/contacts` | List saved contacts |
| POST | `/contacts` | Add a contact |
| GET | `/contacts/search?q=` | Search users by phone/username |

### Conversations
| Method | Endpoint | Description |
|---|---|---|
| GET | `/conversations` | List all conversations (with last message, unread count) |
| POST | `/conversations/direct` | Create or fetch existing 1:1 conversation |
| POST | `/conversations/group` | Create a group conversation |
| GET | `/conversations/{id}` | Get conversation details + participants |
| POST | `/conversations/{id}/members` | Add a member (admin only) |
| DELETE | `/conversations/{id}/members/{user_id}` | Remove a member (admin only) |
| GET | `/conversations/{id}/messages` | Get message history |
| POST | `/conversations/{id}/read` | Mark conversation as read (REST fallback) |

### WebSocket
| Endpoint | Description |
|---|---|
| `ws://.../ws?token=<JWT>` | Persistent connection for real-time messaging, typing indicators, read receipts, and presence updates |

All REST endpoints except `/auth/request-otp` and `/auth/verify-otp` require an `Authorization: Bearer <token>` header.

---

## Assumptions Made

- **OTP delivery is mocked**: since there's no SMS provider integrated, the OTP is returned directly in the `POST /auth/request-otp` response and shown to the user on-screen in a "Dev mode" banner, rather than actually sent via SMS.
- **Encryption is simulated**: no real end-to-end cryptographic key exchange is implemented, per the assignment's explicit allowance.
- **Group admin model**: whoever creates a group is automatically its admin. Only admins can add/remove members. There's currently no multi-admin promotion flow — this could be added by extending `is_admin` toggling on `ConversationParticipant`.
- **Message editing/deletion**: the schema supports soft-deletion (`is_deleted` flag) but this isn't yet exposed via an endpoint or UI action.
- **Contacts vs. conversations**: starting a chat with a searched user automatically creates a conversation; it does not require a separate "add contact" step first, since the assignment's core focus is messaging functionality rather than a strict contacts-first model.
- **Single active session per token**: no refresh-token rotation or multi-device session management is implemented — a JWT is valid until it expires, matching the "mocked" auth requirement.

---

## Known Limitations / Not Yet Implemented

- Online/last-seen indicators are tracked in the backend but not yet surfaced in the conversation list UI.
- No toast/notification system for incoming messages while viewing a different conversation.
- Settings screen (privacy, notifications, appearance) is not yet built.
- Voice/video calls, Stories, and Linked Devices are not implemented as placeholder screens.
- No file/image attachment support (listed as a bonus feature in the assignment, not core).
