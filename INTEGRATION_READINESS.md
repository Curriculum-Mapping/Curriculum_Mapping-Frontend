# Frontend integration readiness

The frontend runs with browser fixtures. [WorkspaceService](src/services/workspaceService.ts) defines the operations used by the screens, and [api.ts](src/services/api.ts) selects the local implementation. Backend source and configuration are unchanged.

| Workflow | Current backend contract | Frontend behavior |
| --- | --- | --- |
| Session and roles | `POST /api/auth/sign-in`, `GET /api/auth/me`, `POST /api/auth/sign-out` | Coordinators land in Course Overview. Lecturers land in the Extractor and can review syllabi for their existing course access. Lecturers without access see a message directing them to their program coordinator. |
| Academic periods and course access | `GET /api/academic-periods`, `GET /api/lecturers/me/courses` | Course filters and coordinator forms use the period catalog. The lecturer session uses existing course access. The frontend provides no lecturer self-selection workflow. |
| Course directory and overview | `GET /api/courses`, `GET /api/courses/overview` | Queries send period IDs, study year, term, status, and search. The coordinator overview uses backend aggregate counts. The lecturer overview derives counts from its scoped course pages. |
| Create and edit courses | `POST /api/courses`, `PATCH /api/courses/:courseId` | Both actions are coordinator-only in the frontend and demo service. Creation supplies `academicPeriodId`. Edits omit the period ID. |
| Course detail and history | `GET /api/courses/:courseId`, `GET /api/courses/:courseId/history` | Detail reads the current syllabus, active draft, latest extraction, and latest confirmed set. History lists syllabus versions, extraction runs, and confirmed set summaries. |
| Syllabus and extraction | `POST /api/courses/:courseId/syllabi`, `GET /api/syllabi/:syllabusId/file` with `variant`, `POST /api/syllabi/:syllabusId/extractions`, `GET /api/extractions/:extractionId` | The editor uploads a file, queues a job with an idempotency key, and polls the returned ID. It handles preparation, failure, retry, warnings, source pages, and coordinator application of suggested metadata. The demo previews local PDFs and simulates conversion failure for DOCX. |
| Review and export | `PUT /api/syllabi/:syllabusId/draft`, `POST /api/syllabi/:syllabusId/confirm`, `GET /api/clo-sets/:cloSetId/export` with `format` | Reviews carry CLO items, the source extraction ID, and the expected revision. Conflicts offer comparison and preserve the working copy until reload is accepted. Confirmations create versioned sets, and export uses the confirmed set ID, including historical sets. |
| Activities and preferences | `GET /api/activities`, `PATCH /api/auth/me/preferences` | The coordinator activity feed uses the backend action types, filters, and pagination. Date boundaries use Cambodia time. Both roles can update their personal theme, with rollback on save failure. |

Coordinator management of lecturer assignments, syllabus deletion, and per-lecturer CLO approval are outside the current backend API. The backend still supports lecturer self-selection and lecturer course creation. Apply the coordinator-only policy server-side and define how lecturer access is provisioned before enabling live integration.

Automatic CLO-to-PLO mapping belongs to the system after confirmation. The current backend has no mapping job or PLO model, so the extractor ends at confirmation.

## Connecting the service later

1. Implement the HTTP transport behind `WorkspaceService`. Forward the same-origin session cookie and the backend error code and message. Combine the lecturer profile with `GET /api/lecturers/me/courses` when restoring their session.
2. Map `academicPeriod.academicYear.{id,label}` to the frontend period model. Map syllabus `originalFilename`, `versionNumber`, `createdAt`, and `mimeType` to the presentation fields. Preserve source page, source extraction, revision numbers, and confirmed set IDs. The history endpoint returns confirmed set counts and extraction summaries.
3. Send syllabus uploads as multipart with a single `file` field. Forward the `Idempotency-Key` header on queue requests. Use binary responses for downloads and preserve the original filename from the backend.
4. Map activity `actor`, `course`, and `actionType` to the feed model. The backend supplies event types and identifiers, which the UI can turn into display text.
5. Run the frontend against a seeded backend to verify sessions, authorization, pagination, conflicts, upload preparation, and exports. The local demo does not exercise the backend session cookie, Gemini, or LibreOffice.
