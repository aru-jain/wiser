# Wiser

**A real-time social and collaboration platform for students**: share posts and stories, follow friends, chat in groups or privately, send files and voice notes, make voice/video calls, and search old conversations by meaning.

[**Live demo**](https://wiser-mhnp.onrender.com) · [Report a bug](https://github.com/aru-jain/wiser/issues)

> The demo runs on Render's free plan, so the first visit after a period of inactivity can take about a minute to wake up.

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-333333?logo=webrtc&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=white)
[![CI/CD](https://github.com/aru-jain/wiser/actions/workflows/ci.yml/badge.svg)](https://github.com/aru-jain/wiser/actions/workflows/ci.yml)

<!-- Add screenshots here, for example:
![Login](docs/login.png)
![Chat](docs/chat.png)
-->

## Features

| Area | What it does |
|---|---|
| **Accounts** | Sign up and log in with bcrypt-hashed passwords and 7-day JWTs. Optional "Continue with Google" sign-in |
| **Feed** | Image posts with likes and comments. The feed shows your posts and posts from people you follow |
| **Following** | Search for people by username and follow or unfollow them |
| **Stories** | Photo or video stories that expire automatically after 24 hours (MongoDB TTL index), with a viewers list |
| **Group chat** | Create groups from people you follow, add members (owner only), leave a group, see how many members are online |
| **Direct messages** | Private chats with friends you follow, with online/offline status |
| **Sharing** | Images, audio, video, `.zip` and `.docx` files up to 10 MB, plus hold-to-record voice notes |
| **Calls** | One-to-one voice and video calls over WebRTC, with mute and camera toggle |
| **Semantic search** | Find messages by meaning ("what did we decide about the deadline?"), limited to your own groups and DMs |
| **Help chatbot** | A RAG assistant that answers questions about using Wiser from the project's own docs |
| **Redis (optional)** | Shared rate-limit counters and a cache for repeated chatbot answers |

## Architecture

```mermaid
flowchart LR
    B[Browser<br/>HTML, CSS, JavaScript] -- HTTP / JSON --> E[Express REST API]
    B -- WebSocket --> S[Socket.IO]
    B <-. WebRTC media, peer to peer .-> B2[Other browser]
    E --> M[(MongoDB Atlas)]
    S --> M
    E --> C[Cloudinary<br/>file storage]
    E --> L[Groq LLM<br/>chatbot answers]
    E -. optional .-> R[(Redis)]
    S -. optional .-> R
```

- **REST** handles accounts, posts, stories, follows, groups and uploads.
- **Socket.IO** carries chat messages, presence and WebRTC signalling. Each socket is authenticated with the user's JWT, so the server never trusts a user ID sent by the client.
- **WebRTC** media flows directly between the two browsers. The server only relays small signalling messages, using a public STUN server for NAT traversal.
- **Semantic search** embeds each message together with the two before it, using `all-MiniLM-L6-v2` (384 dimensions) running locally through Transformers.js. Results are ranked by cosine similarity and filtered to the groups and DMs the requesting user belongs to.
- **Chatbot** retrieves the closest sections of `backend/knowledge/wiser-help.md` and asks the LLM to answer only from that context, with a fallback when nothing relevant is found.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript, Socket.IO client, WebRTC, MediaRecorder |
| Backend | Node.js, TypeScript, Express, Socket.IO, Multer |
| Database | MongoDB with Mongoose (Atlas in production) |
| Auth | JWT, bcrypt, Google Identity Services |
| AI | Transformers.js (MiniLM embeddings), Groq-hosted LLM |
| Storage | Cloudinary |
| Optional | Redis (ioredis, rate-limit-redis, Socket.IO Redis adapter) |
| Hosting | Render (app), MongoDB Atlas (database) |
| Testing | Node.js built-in test runner |
| CI/CD | GitHub Actions, Render Deploy Hook |

## Project structure

```
wiser/
├── .github/
│   └── workflows/
│       └── ci.yml          # CI/CD pipeline
├── backend/
│   ├── knowledge/          # help-bot documentation (wiser-help.md)
│   ├── src/
│   │   ├── config/         # database and Redis connections
│   │   ├── controllers/    # route handlers
│   │   ├── middleware/     # auth, uploads, rate limiting
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # REST routes
│   │   ├── scripts/        # ingest and reindex jobs
│   │   ├── services/       # search, chatbot, embeddings, cache
│   │   ├── sockets/        # chat, calls, presence
│   │   ├── utils/
│   │   └── server.ts       # entry point
│   ├── tests/              # unit and API tests
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── css/
│   ├── images/
│   ├── js/                 # auth, search, groups, friends, chatbot widgets
│   ├── index.html          # login
│   ├── signup.html
│   ├── upload.html         # dashboard (feed and stories)
│   └── chat.html
└── .gitignore
```

## Getting started

### Prerequisites

- Node.js 18 or newer
- A MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works)
- A [Cloudinary](https://cloudinary.com) account for uploads
- A [Groq](https://console.groq.com) API key for the chatbot
- Optional: a Google OAuth client ID and a Redis instance

### Run locally

```bash
git clone https://github.com/aru-jain/wiser.git
cd wiser/backend
npm install
```

Create `backend/.env` (see the table below), then load the help-bot documents and start the server:

```bash
npm run ingest        # embeds backend/knowledge/*.md into MongoDB
npm run dev           # or: npm run build && npm start
```

Open <http://localhost:3000>. The first embedding request downloads the small embedding model (about 25 MB) and caches it.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string, including the database name (`/wiser`) |
| `JWT_SECRET` | Yes | Long random string used to sign tokens |
| `GROQ_API_KEY` | Yes | Key for the help chatbot |
| `GROQ_MODEL` | Yes | A chat model available to your Groq key |
| `CLOUDINARY_URL` | Yes | `cloudinary://API_KEY:API_SECRET@CLOUD_NAME` |
| `GOOGLE_CLIENT_ID` | No | Enables the Google sign-in button |
| `REDIS_URL` | No | Enables Redis rate limiting and answer caching (`rediss://...`) |
| `SOCKET_REDIS` | No | Set to `1` to use the Socket.IO Redis adapter when running several instances |
| `NODE_ENV` | No | Set to `production` when deployed |
| `PORT` | No | Defaults to 3000 (Render sets it automatically) |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Scripts (run from `backend/`)

| Command | Purpose |
|---|---|
| `npm run dev` | Start the server with ts-node |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run ingest` | Re-embed the help-bot documents (run after editing `knowledge/`) |
| `npm run reindex` | Build search embeddings for existing messages |
| `npm run test:unit` | Run the unit tests (build first) |
| `npm run test:api` | Run the API tests against a running server |

## Testing

Unit tests cover pagination helpers and the authentication middleware. API tests cover signup, login and access to the feed.

```bash
npm run build
npm run test:unit

npm start             # needs MongoDB and JWT_SECRET
npm run test:api      # in a second terminal
```

The API tests create users, so point `MONGODB_URI` at a local or test database, never production. They use `http://localhost:3000` unless `TEST_URL` is set.

## CI/CD pipeline

GitHub Actions runs `.github/workflows/ci.yml` on every pull request and on every push to `main`.

```mermaid
flowchart LR
    A[Push or pull request] --> B[Install] --> C[Build and type-check] --> D[Unit tests] --> E[API tests with MongoDB]
    E -- push to main only --> F[Deploy to Render]
```

- **CI:** installs dependencies, compiles the TypeScript, runs the unit tests, then starts the server against a temporary MongoDB container and runs the API tests.
- **CD:** if every check passes on a push to `main`, the workflow calls the Render Deploy Hook. Pull requests are never deployed.

## API overview

Protected routes expect an `Authorization: Bearer <token>` header. Post upload, likes, comments and deletes do not check it yet (see [Roadmap](#roadmap)).

| Area | Endpoints |
|---|---|
| Auth | `POST /signup`, `POST /login`, `POST /api/auth/google`, `GET /api/auth/config` |
| Posts | `GET /posts`, `POST /upload`, `POST /like/:id`, `POST /comment/:id`, `DELETE /post/:id`, `DELETE /comment/:postId/:index` |
| Stories | `POST /story`, `GET /stories`, `POST /story/view/:id`, `DELETE /story/:id` |
| Following | `GET /api/users/search?q=`, `GET /api/follow/following`, `POST /api/follow/:userId`, `DELETE /api/follow/:userId` |
| Groups | `POST /api/groups`, `POST /api/groups/:id/members`, `DELETE /api/groups/:id/members/me` |
| Files | `POST /chat-upload` |
| Search | `POST /api/search/messages` |
| Chatbot | `POST /api/chatbot` |

### Real-time events

| Direction | Events |
|---|---|
| Client → server | `group:history`, `group:message`, `group:delete`, `chat:dm`, `chat:dm:history`, `chat:dm:delete`, `call:offer`, `call:answer`, `call:ice`, `call:end`, `call:reject` |
| Server → client | `groups:list`, `groups:online`, `group:message`, `group:history`, `chat:users`, `chat:dm`, `chat:dm:history`, `chat:deleted`, `call:incoming`, `call:answered`, `call:ice`, `call:ended`, `call:rejected` |

## Security

- Passwords are hashed with bcrypt, and sessions use signed JWTs.
- Socket connections are verified with the token, so identity comes from the server.
- Login and signup validate input types before touching the database, which blocks NoSQL operator injection.
- Group membership is checked on every group event, and search results are filtered on the server to the user's own groups and DMs.
- Uploads are limited by file type and size (10 MB), and links are validated before they are stored.
- Rate limits protect login, search, follow and chatbot endpoints. They use Redis when configured and fall back to memory otherwise.
- User-supplied text is escaped before it is rendered.
- **Known limitation:** post upload, likes, comments and deletes still trust the user ID sent by the client.

## Deployment (Render and MongoDB Atlas)

1. Push the repo to GitHub and create a **Web Service** on Render. Leave **Root Directory** empty, because the server also serves the `frontend/` folder.
2. Settings:

| Setting | Value |
|---|---|
| Build command | `cd backend && npm install --include=dev && npm run build` |
| Start command | `cd backend && npm start` |
| Region | Choose the one closest to your users (cannot be changed later) |

3. Add the environment variables from the table above. Set `NODE_ENV=production`.
4. In MongoDB Atlas, allow access from your host under **Network Access**. Render's free tier has no fixed IP, so `0.0.0.0/0` is required.
5. For Google sign-in, add your Render address to **Authorized JavaScript origins** in Google Cloud Console.
6. For automatic deployment, copy the **Deploy Hook** URL from the Render service settings and set **Auto-Deploy** to **Off**.
7. In GitHub, go to **Settings → Secrets and variables → Actions** and save the URL as `RENDER_DEPLOY_HOOK`.

## Troubleshooting

- **`querySrv ECONNREFUSED` when connecting to Atlas locally:** some networks block SRV DNS lookups. Use Atlas's standard `mongodb://host1,host2,host3/...` connection string instead of `mongodb+srv://`.
- **Images or voice notes show broken links:** records saved before the move to Cloudinary hold old local URLs. Delete them from the database and upload again.
- **Google button is missing:** `GOOGLE_CLIENT_ID` is not set, or your address is not listed under authorized origins.
- **PowerShell fails installing `@socket.io/redis-adapter`:** quote the package name: `npm install "@socket.io/redis-adapter"`.

## Roadmap

- Move the remaining routes (likes, comments, deletes, story views) behind the JWT middleware
- Show stories only from people you follow
- TURN server for calls between strict networks
- Group video calls
- Password reset by email
- Broader test coverage (posts, groups, chat)

## License

Released under the MIT License. See `LICENSE` for details.
