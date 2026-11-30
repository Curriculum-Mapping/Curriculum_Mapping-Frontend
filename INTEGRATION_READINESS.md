# Backend integration readiness

The frontend remains on `mockApi`. No backend endpoint is called by the application shell in this preparation pass.

## Implemented backend and matching UI

| Backend capability | Frontend readiness |
| --- | --- |
| Session sign-in, sign-out, and profile | Sign-in, protected routing, sign-out, and nullable coordinator onboarding handling are ready. |
| Academic periods and course options | Setup and course forms expose academic year, study year, term, and course selection. Replace hardcoded mock options with `/academic-periods` and period-scoped `/course-options`. |
| Lecturer selections | Add/remove rows, duplicate prevention, initial setup, and later course management are ready. |
| Paginated course directory | Filters, result totals, previous/next page controls, empty states, and study-year grouping are ready. |
| Coordinator overview | Metrics, readiness pipeline, filters, course creation, and course navigation are ready. |
| Course detail and coordinator updates | Read-only period metadata and editable permitted course fields match backend authorization. |

## Planned backend routes with reserved UI

| Planned capability | Existing UI |
| --- | --- |
| Syllabus upload, original download, and PDF preview | Extractor upload/drop zone, preparation states, preview, original download, retry, and replacement confirmation. |
| Durable extraction jobs | Queued, processing, succeeded, failed, retry, and empty-result states. |
| Shared CLO draft and revision conflicts | Draft editing, expected revision, conflict comparison, reload, save, and confirm actions. |
| Immutable confirmed sets and export | Confirmed CLO tab plus CSV/JSON export controls. |
| Course and syllabus history | Course History tab and current-version labels. |
| Activities | Coordinator-only searchable/filterable audit feed. |
| Theme preferences | Light/dark preference UI with optimistic, saving, success, and error states. |

## Integration boundary

- Keep backend DTOs and UI models separate. `src/integration/backend-contract.ts` contains the initial DTOs, payloads, routes, and mapping helpers.
- Replace `src/services/api.ts` with an HTTP implementation only when integration begins.
- Load `/auth/me` and lecturer selections together for lecturers, then merge `courseIds` through `profileFromBackend`.
- Use backend academic-period IDs for course creation; do not send academic year, study year, and term as authorization inputs.
- Preserve server pagination metadata instead of assuming all courses are loaded.
- Treat backend error codes as UI state, especially `UNAUTHENTICATED`, `ONBOARDING_REQUIRED`, `COURSE_EXISTS`, `REVIEW_CONFLICT`, `PAYLOAD_TOO_LARGE`, and `INVALID_INPUT`.
- The backend modules for syllabi, extraction, reviews, history, activities, exports, and preferences are currently placeholders. Do not treat a `204` placeholder as a completed workflow.
- The Course Workspace includes a prepared "Remove current PDF" flow for the mock environment. The backend currently has no syllabus delete/archive route; integration needs an explicit retention-safe endpoint before enabling that action against real data.
- Coordinator lecturer assignment is prepared in Course Overview and Course Workspace using mock data. The current backend explicitly supports lecturer self-selection only and does not expose teaching teams to coordinators. Integration requires coordinator-authorized course staffing endpoints, such as `GET /courses/:courseId/lecturers` and `PUT /courses/:courseId/lecturers`.
- Per-lecturer confirmation status is also a new backend requirement. The current confirmed CLO record identifies one confirming actor, but it cannot represent confirmation or acknowledgement by every assigned lecturer. Add a course/CLO-version lecturer confirmation model before wiring these status labels to real data.
