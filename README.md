# @cosmic-arcana/sdk

Shared contracts and authentication helpers between Cosmic Arcana services. NestJS is an optional
peer dependency for services using the guards; `jose` verifies and signs tokens.

Cosmic Arcana is **vibe-coded** with Claude remote control **and** Cursor (~$190 usage credits left
after the hackathon).

- `SpreadCreatedV1` + `parseSpreadCreatedEnvelope` — the `spread.created` domain event and its
  broker envelope. Versioned from day one; parsing rejects anything else.
- `SpreadDetailsV1` — tarot-service-api's spread resource, re-queried by projections.
- `SpreadHistoryPageV1` — history-service-api's page response.
- `SPREAD_CREATED_EVENT`, `SPREAD_CREATED_QUEUE` — the names producer and consumer must agree on.
- `TAROT_MESSAGE_PATTERNS` and request types — Tarot request-response RPC contracts.
- `authenticatedRpcEnvelope` — carries a user access token to an RPC service in `meta.authorization`.
- `RpcError` — the shared TCP error shape (`code`, `message`, `correlationId`, `retryable`).
- `attachCorrelationMetadata` — attaches the current request ID to Nest TCP packet metadata, outside
  the validated payload.
- `OBO_TOKEN_EXCHANGE_GRANT` and request/response types — the Identity token-exchange contract.

Every parser throws `ContractViolationError` and strips unknown fields, so a message from the
broker is data, never trusted input.

Each `@MessagePattern` listener uses its DTO from `@cosmic-arcana/contracts` and the service's
global `ValidationPipe`. RPC apps register `RPC_CONTEXT_INTERCEPTORS`: the interceptor reads TCP
metadata, opens the shared `AsyncLocalStorage` context, and converts handler and validation errors
to `RpcError`. Auth guards also return that shape for rejected RPC tokens and scopes.

At a request boundary, create or validate the correlation ID and call `runWithCorrelationId` while
handling the request. Configure each outgoing TCP client once with `attachCorrelationMetadata(client)`;
its dispatch hook reads the ID from `AsyncLocalStorage` for every `send()`. Do not put the
correlation ID in the authentication envelope or business payload. TCP callers should apply an
RxJS `timeout` and map errors with `toRpcCallError`, then retry only operations that are safe to
repeat and whose error is marked retryable.

## Tarot request-response RPC

Tarot validates every bearer token itself. A caller sends the token in the shared envelope; it
does not send a `userId`. Tarot derives the user from the verified token's `sub`, checks the
required scope at the `@MessagePattern` boundary, and scopes the database read by both `sub` and
reading ID.

### BFF

The BFF forwards its user's access token only when that token's audience includes Tarot and it
contains the requested scope. `AUTH_AUDIENCES` in Tarot is configured with Tarot's single audience.

```ts
const envelope = authenticatedRpcEnvelope<GetTarotReadingRequestV1>(
  { readingId },
  userAccessToken,
);
const reading = await firstValueFrom(
  tarotClient.send<SpreadDetailsV1>(TAROT_MESSAGE_PATTERNS.getReading, envelope),
);
```

For a read, the token needs `spreads:read`; create uses `spreads:create` and includes
`question` plus `idempotencyKey` in the envelope's `data`.

### MCP server

The MCP server performs the token exchange. First, the user registers the agent at
`POST /agents` and grants it `spreads:read` at `PUT /agents/:id/consent`. The client secret is
returned once during agent registration. The MCP server then posts this request to Identity's
`/oauth2/token` endpoint:

```ts
const request: OboTokenExchangeRequest = {
  grant_type: OBO_TOKEN_EXCHANGE_GRANT,
  subject_token_type: OBO_SUBJECT_TOKEN_TYPE,
  client_id: agentClientId,
  client_secret: agentClientSecret,
  subject_token: userAccessToken,
  audience: tarotAudience,
  scope: SpreadScope.READ,
};
```

The subject token must be an Identity-issued user access token with the API audience. Identity
checks its signature, issuer, expiration, scopes, agent ownership, active status, credentials,
and consent. The OBO result has the user as `sub`, Tarot as `aud`, the agent in `act`, and only
the consented requested scopes. The MCP server sends `access_token` through
`authenticatedRpcEnvelope` just like the BFF does; Tarot independently validates it.

These are request-response messages: use `ClientProxy.send`. Use broker events only for
asynchronous facts that have no response payload.

```bash
npm install
npm run build     # services depend on dist/ through file:../cosmic-arcana-sdk
npm test
```
