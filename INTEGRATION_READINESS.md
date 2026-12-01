# Frontend integration

The finalized frontend calls the Express API through `src/services/api.ts`, which exports the HTTP implementation of `WorkspaceService`. `httpApi.ts` translates successful backend DTOs into typed view models. `features/auth/api.ts` handles transport, structured errors, and session invalidation. The Vite development server forwards `/api` to Express via `API_PROXY_TARGET`.

The AppContext hydrates the server profile before protected routing. Academic periods load and retry independently. Feature reads abort on route or query changes, and session changes invalidate responses from earlier requests. A protected 401 returns the user to sign-in. A 403 reports the operation's authorization error.

Operational screens use the real service for sessions, lecturer selections, offering creation and edits, the Workspace and Overview, syllabi, extraction, reviews, confirmations, history, exports, Activities, and account preferences. Leader fixtures and the standalone prototype are isolated from the application service.

See the [development specification](DEVELOPMENT_SPECIFICATION.md) and [Phase 3B report](../Documentation/Phase3B_Report.md) for the integrated flow and verification results.
