# PearBareChat

Serverless peer-to-peer chat across desktop (terminal) and mobile (Android & iOS).

---

## What Changed (Enhancement Summary)

### 1. Redux Store — `app/src/store/chatSlice.js`
| What | Before | After |
|------|--------|-------|
| Message deduplication | None | Deduplicates by `id` in reducer |
| Message cap | Unbounded | Capped at 1 000 messages; oldest dropped |
| System messages | Not supported | `addSystemMessage(text)` action |
| Connection status | Not tracked | `connectionStatus: 'disconnected' \| 'connecting' \| 'connected'` |
| Clear messages | Not supported | `clearMessages()` action |

### 2. Memoized Selectors — `app/src/store/selectors.js` *(new)*
- `selectDisplayMessages` — `createSelector`-based derived list that inserts **date separators** and computes **`isGrouped`** (consecutive same-sender messages within 5 min). The list is reversed so index 0 = newest, matching the inverted `FlatList` contract.
- `selectPeersCount`, `selectRoomTopic`, `selectConnectionStatus` — primitive selectors replacing inline `state.chat.*` access.

### 3. Event Bus — `app/src/lib/uiEvent.js`
Added `PEER_EVENT_UI` event (`{ type: 'join' | 'leave' }`).

### 4. RPC Handler — `app/src/lib/rpc.js`
- Tracks `prevPeerCount` (module-level) to detect join vs leave from a count delta.
- Emits `PEER_EVENT_UI` before `CONNECTIONS_UI` on every peer count update.
- Peer count is now parsed as an integer before emission.

### 5. Home Screen — `app/src/screen/HomeScreen/index.js`
| Feature | Detail |
|---------|--------|
| **Dark Keet-inspired theme** | GitHub-dark colour palette (`#0D1117` bg, `#58A6FF` accent) |
| **Date separators** | Hairline row + label ("Today", "Yesterday", "Mon 20 Mar") between day groups |
| **Message grouping** | Consecutive messages from same sender within 5 min suppress sender label and reduce spacing |
| **System messages** | "A peer joined / left the room" rendered as centred italic rows |
| **Peer colour coding** | Each remote peer gets a stable colour derived from their member ID hash |
| **Share topic button** | Taps `Share.share()` with the room's hex topic |
| **Connection status dot** | Green when >= 1 peer online, grey otherwise |
| **Empty state** | "Waiting for peers..." or "Send the first message!" depending on peer count |
| **Creating indicator** | Button text changes to "Creating..." while room is being set up |
| **FlatList optimisation** | `initialNumToRender=20`, `maxToRenderPerBatch=15`, `updateCellsBatchingPeriod=50`, `windowSize=7` |

---

## Project Structure

```
PearBareChat/
├── app/                         # React Native mobile app (primary focus)
│   ├── src/
│   │   ├── component/
│   │   │   └── BareProvider.js  # React context bridging UI to native RPC
│   │   ├── hook/
│   │   │   └── useWorklet.js    # Initialises Bare worklet + RPC client
│   │   ├── lib/
│   │   │   ├── rpc.js           # RPC handler (worklet <-> UI)   <- modified
│   │   │   └── uiEvent.js       # TinyEmitter event bus          <- modified
│   │   ├── screen/
│   │   │   └── HomeScreen/
│   │   │       └── index.js     # Main chat UI                   <- rewritten
│   │   └── store/
│   │       ├── chatSlice.js     # Redux slice                    <- enhanced
│   │       ├── index.js         # Redux store config
│   │       └── selectors.js     # Memoized selectors             <- NEW
│   ├── worklet/
│   │   ├── api.mjs              # Shared API constants (unchanged)
│   │   └── app.mjs              # Bare P2P backend (unchanged)
│   └── package.json
└── terminal/                    # CLI test client
    └── README.md
```

---

## Setup

### Prerequisites
- Node.js >= 18
- Xcode (iOS) or Android Studio (Android)
- For terminal client: `npm install -g pear`

### Install & Run

```bash
cd app
npm install

# iOS
npm run ios          # bundles worklet + opens Expo on iOS simulator

# Android
npm run android      # bundles worklet + opens Expo on Android emulator
```

### Viewing Logs

```bash
# iOS — start Metro then run via Xcode to see native logs
npm start

# Android — logcat filtered to Bare runtime
npm run barelog
```

---

## Testing

### Two-Instance Chat (Mobile <-> Mobile)

1. Run the app on **two** simulators or devices.
2. On **Instance A** tap **Create Room** — a 64-character hex topic appears in the header.
3. Tap the **share icon** (arrow up-right) in Instance A's header to copy/share the topic.
4. On **Instance B** paste the topic into "Paste topic hash…" and tap the join arrow.
5. The status dot turns **green** and "A peer joined the room" appears on both instances.
6. Send messages — blue bubbles (your own), dark grey bubbles (remote peer).

### Mobile <-> Terminal

1. Create a room in the mobile app and copy the topic from the header.
2. Open the terminal client:

```bash
cd terminal
npm install
pear run --dev . <topic-hash>
# [info] Joined chat room...
```

3. Type in the terminal to send messages to the mobile app and vice versa.

---

## Feature Verification Guide

| Feature | How to verify |
|---------|--------------|
| **Date separator** | Send a message, change device date to tomorrow, send another — separator row appears between them |
| **Message grouping** | Send 3 messages in quick succession — 2nd and 3rd have no sender label, tighter top margin |
| **System messages** | Connect then disconnect a peer — "A peer joined/left the room" appears centred in chat |
| **Peer colours** | Have two remote peers connect — each renders their sender label in a distinct colour |
| **Share topic** | Tap the share icon in header — native OS Share sheet opens with the hex topic string |
| **Connection dot** | Green = at least one peer connected; grey = no peers |
| **Empty state** | Join/create a room before sending — placeholder shows context-aware message |
| **Deduplication** | (Inspect Redux state) Dispatching addMessage twice with the same `id` leaves only one entry |
| **1 000 message cap** | (Inspect Redux state) Store never exceeds 1 000 entries; oldest are dropped first |

---

## Architecture — Message Flow

```
User types → handleSend()
  |- dispatch addMessage (local)     -> Redux -> selectDisplayMessages -> FlatList
  \- backend.sendMessage(text)
       -> RPC API_SEND_MESSAGE
       -> Worklet: writes to all swarm peers

Remote peer sends data
  -> Worklet 'data' event -> receivedMessage()
  -> RPC API_RECEIVE_MESSAGE
  -> rpcHandler -> uiEvent.emit(RECEIVE_MESSAGE_UI)
  -> HomeScreen listener -> dispatch addMessage (remote)
  -> selectDisplayMessages recomputes -> FlatList re-renders

Peer connects / disconnects
  -> Worklet 'update' event -> updatePeersCount()
  -> RPC API_UPDATE_CONNECTIONS
  -> rpcHandler: count delta -> uiEvent.emit(PEER_EVENT_UI)
  -> HomeScreen listener -> dispatch addSystemMessage
  -> selectDisplayMessages inserts system row -> FlatList re-renders
```

---

## Performance Notes

- **`selectDisplayMessages`** is memoized via `createSelector` — recomputes only when `state.chat.messages` changes, not on peer count or topic updates.
- **`MessageBubble`** is wrapped in `React.memo` — re-renders only when its `item` prop reference changes (RTK/Immer ensures structural sharing for unchanged items).
- **`MAX_MESSAGES = 1000`** keeps the store array bounded; oldest items are spliced from the front only when the cap is hit.
- FlatList `windowSize={7}` keeps roughly 3 screen-heights of content rendered above and below the viewport.

---

## Known Constraints

- Peer identity on join/leave is inferred from count delta only (the worklet's `update` event does not expose the peer's key — only `connection` events do). System messages say "A peer joined" rather than naming the peer.
- The worklet layer (`app/worklet/app.mjs`) was intentionally left unchanged per the task specification.
