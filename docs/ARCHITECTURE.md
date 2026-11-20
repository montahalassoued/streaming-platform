# Architecture Overview

This document summarizes the realtime and integration architecture for the streaming backend.

## Components

- **Redis Pub/Sub**: used for decoupled eventing between modules. Channels in use:
  - `chat.system.message` — system-generated chat messages (broadcast to WebSocket rooms)
  - `stream.went.live` — emitted when a streamer goes live (used to notify followers via SSE)
  - `vod.process` — emitted when a stream ends; consumed by `VodProcessWorker`
  - `chat.message.deleted` — emitted when a moderator soft-deletes a message; consumed by `ChatGateway`
  - `streamer.settings.updated` — emitted when a streamer updates channel settings; **intentional no-op** (see below)

- **WebSocket (Socket.IO)**: handles interactive chat in the `/chat` namespace. Clients join rooms named `stream:{streamId}`. JWT authentication is required at handshake — unauthenticated connections are rejected immediately.

- **Server-Sent Events (SSE)**: used for one-way per-user notifications (followers). Endpoint: `GET /notifications/sse`. A 25-second heartbeat comment (`: heartbeat`) is written to each connection to prevent proxy/load-balancer idle timeouts.

- **VodProcessWorker**: subscribes to `vod.process` on module init. When a stream ends, it looks up the stream record, then upserts a VOD row: `videoUrl = stream.hlsUrl`, `isPublic = true`, `durationSeconds = endedAt − startedAt`. If a VOD for that stream already exists it is updated; otherwise a new row is created.

- **ChatMessageReactionEntity**: tracks per-user reactions (e.g., `like`, `heart`) on chat messages. Stored in the `chat_message_reactions` table. Reactions are not surfaced through the API yet but the schema is in place.

## Flow Examples

### Stream goes live
1. Streamer starts stream; `StreamsService` publishes `stream.went.live` and `chat.system.message` on Redis.
2. `NotificationsService` subscribes to `stream.went.live`, queries followers from `follows`, and pushes SSE events to connected followers.
3. `ChatGateway` subscribes to `chat.system.message` and broadcasts to the `stream:{streamId}` Socket.IO room.

### Stream ends
1. `StreamsService` publishes `vod.process` with `{ streamId, startedAt, streamKey }`.
2. `VodProcessWorker` receives the event and upserts a VOD record with `isPublic = true`.

### Message moderated
1. Streamer calls the streamer panel to delete a message; `StreamerService` sets `isDeleted = true` and publishes `chat.message.deleted` with `{ messageId }`.
2. `ChatGateway` receives the event, looks up the message to get `streamId`, and emits `messageDeleted: { messageId }` to the `stream:{streamId}` room.
3. Connected clients can hide the message immediately.

### streamer.settings.updated (no-op)
- `StreamerService` publishes `{ streamerId }` when channel settings change.
- `NotificationsService` subscribes and **logs receipt but takes no action**. The payload only carries `streamerId`; mapping that to a connected SSE client (keyed by `userId`) requires an additional DB lookup and a defined frontend contract. Implement the push once the frontend team specifies the expected UI reaction.

## Design rationale
- Redis pub/sub decouples modules and avoids circular dependency injection.
- SSE horizontal scaling limitation: the `clients` map in `NotificationsService` is per-instance. Multi-replica deployments require sticky sessions (e.g., nginx `ip_hash`) or a shared delivery mechanism (e.g., Redis streams). This is a known limitation; sticky sessions are the minimum viable fix.

## Target Architecture

The target architecture is a modular monolith with independently deployable
workers and a separately deployable chat service. The core business modules
remain together until their boundaries and reliability guarantees are mature.

```text
Modular monolith
├── REST API
├── Auth, users, streams, payments, VOD, and notifications
├── Redis cache and realtime coordination
├── Transactional outbox
├── Kafka domain events
├── Background workers
└── Separate chat service
```

### Domain ownership

- **API** owns identity, users, streams, subscriptions, payments, and stream
  metadata.
- **Chat service** owns chat messages, reactions, moderation, presence, and
  chat-specific persistence.
- **Workers** own asynchronous VOD and background processing.
- **Media infrastructure** owns ingest, transcoding, storage, and delivery.
- Cross-domain communication uses application interfaces or versioned events,
  not direct entity or repository access.

The chat service will use a separate PostgreSQL database. Redis will be used
for presence, rate limiting, cache, and Socket.IO fan-out; it will not be the
durable source of truth for business events.

## Implementation Plan

### Phase 1: Architecture baseline

Define service boundaries, data ownership, Kafka topic conventions, event
envelopes, idempotency and correlation identifiers, configuration contracts,
local Docker topology, and initial reliability targets.

### Phase 2: Platform foundation

- Validate environment variables at startup.
- Remove unsafe development secret fallbacks.
- Add structured logging, correlation IDs, health checks, and readiness checks.
- Add graceful shutdown and dependency checks.
- Establish a complete PostgreSQL migration baseline.
- Add database constraints, indexes, integration-test infrastructure, and
  Docker health checks.

### Phase 3: Domain boundaries

Refactor the existing modules so controllers do not contain business logic and
modules do not access unrelated repositories or entities directly. Define
explicit application services, DTOs, interfaces, and domain events for streams,
chat, donations, notifications, VOD, users, and subscriptions.

### Phase 4: Transactional outbox

Add an `outbox_events` table. Business changes and outbox records must be
written in the same database transaction. Each event should contain:

- `eventId`
- `eventType` and schema version
- Aggregate type and ID
- Occurrence timestamp
- Correlation ID
- Idempotency key
- Serialized payload
- Retry and publication status

Events should be published asynchronously and marked as published only after
broker confirmation. Failed events must remain observable and retryable.

### Phase 5: Kafka event platform

Add Kafka and a local Kafka UI to Docker Compose. Define consumer groups,
retry topics, dead-letter topics, schema validation, and duplicate-event
handling.

Initial topic families:

- `stream.lifecycle`
- `chat.events`
- `notification.events`
- `payment.events`
- `vod.jobs`
- `audit.events`

Use `streamId` as the partition key for stream and chat events, `paymentId`
for payment events, and `userId` for user notifications.

### Phase 6: Durable workers

The current [`VodProcessWorker`](../src/workers/vod-process.worker.ts) uses
Redis Pub/Sub and runs inside the API process. Replace this with a separately
deployable worker that consumes durable VOD jobs.

The worker must support retries, idempotency, job status, cancellation,
progress events, and dead-letter handling. BullMQ may be used for local
background jobs, while Kafka remains the durable domain-event backbone.

### Phase 7: Cloud-ready media

Define adapters for:

- Authenticated RTMP ingest
- Signed ingest callbacks
- Stream lifecycle state transitions
- Object storage
- Transcoding
- HLS/DASH output
- Signed playback URLs
- CDN origin protection
- VOD retention and cleanup

Docker Compose should provide local substitutes so media workflows can be
tested without requiring cloud resources. The current RTMP configuration in
[`docker/nginx-rtmp.conf`](../docker/nginx-rtmp.conf) must not allow
unrestricted publishing in production.

### Phase 8: Chat service extraction

Create a separate NestJS chat service with:

- Socket.IO/WebSocket connections
- JWT authentication
- Stream-room membership
- Redis adapter and presence
- Message persistence in the chat database
- Moderation and rate limiting
- Reactions and retention policies
- Kafka event publishing

The API must not directly own chat entities after extraction. Chat must remain
available while the main API is restarted, and multiple chat instances must
share rooms and presence correctly.

### Phase 9: Security and observability

Add OpenTelemetry traces, metrics, structured logs, dashboards, Kafka lag
metrics, Redis latency metrics, database pool metrics, WebSocket metrics, and
audit logs.

Security work includes RBAC enforcement, webhook replay protection, signed
media URLs, restricted Swagger and infrastructure endpoints, explicit CORS
origins, protected stream lifecycle endpoints, and chat abuse controls.

### Phase 10: Resilience validation

Test API integration, event contracts, duplicate events, consumer restarts,
broker and Redis outages, database outages, worker crashes, chat reconnects,
viewer-count consistency, payment webhook replay, media failures, load, and
soak behavior.

Operational runbooks should document recovery from failed consumers, delayed
outbox events, dead-letter messages, unavailable dependencies, and partial
media processing.

## Engineering Rules

- Keep business logic out of controllers.
- Prefer explicit types and domain interfaces over broad casts.
- Do not silently swallow infrastructure failures.
- Comment non-obvious architectural decisions and temporary compatibility
  behavior.
- Add focused tests for every reliability guarantee.
- Keep transport adapters separate from domain logic.
- Preserve backward compatibility while services are extracted.
- Update this document whenever service ownership, event contracts, or
  deployment topology changes.

The guiding principle is: **make the monolith reliable and boundary-safe
before distributing it**.
