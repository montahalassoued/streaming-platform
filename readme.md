# Streaming Platform Backend

NestJS backend for a streaming platform with PostgreSQL, Redis, JWT
authentication, live streams, VODs, chat, subscriptions, donations, and
notifications.

## Architecture

The project follows a modular-monolith approach with independently deployable
workers and a separately deployable chat service as the platform grows.

```text
Clients
   ↓
Cloudflare / NGINX edge
   ↓
Modular API ─── PostgreSQL
   │
   ├── Redis: cache, presence, rate limiting, realtime coordination
   ├── Transactional outbox
   ├── Kafka: durable versioned domain events
   └── Workers: VOD and background processing

Chat service ─── Redis ─── Chat PostgreSQL

Media plane: ingest → transcode → object storage → CDN
```

The core modules remain together until their boundaries and reliability
guarantees are mature. Chat owns its messages, moderation, presence, and
separate database. Redis is used for ephemeral realtime state, not as the
durable source of truth for business events.

See the detailed implementation roadmap in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

![Streaming Platform Architecture](streaming-platform-architecture.png)

## Features

- Modular NestJS API
- PostgreSQL with TypeORM migrations
- JWT access and refresh tokens
- Live stream lifecycle management
- VOD processing
- WebSocket chat
- Redis caching and realtime coordination
- Donations and subscriptions
- In-app and email notification support
- Swagger API documentation

## Requirements

- Node.js 18+
- npm
- PostgreSQL
- Redis

## Setup

Install dependencies:

```bash
npm install
```

Start the API:

```bash
npm run start:dev
```

Run the local API and Redis services with Docker:

```bash
docker compose up --build
```

The API is available at `http://localhost:3000` and Swagger is available at
`http://localhost:3000/api`.

## Database diagram

![Schema ERD](assets/schema_erd_revised_v2.svg)

## Verification

Run the build and automated tests:

```bash
npm run build
npm test
```

Continuous integration runs formatting checks, the build, unit tests, and
integration tests for every push to `main` and every pull request.
