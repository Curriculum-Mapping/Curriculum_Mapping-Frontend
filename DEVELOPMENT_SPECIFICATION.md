# Curriculum Mapping System Frontend Specification

CADT Capstone Project

Build one React application for Lecturers and Program Coordinators using React, Vite, and TypeScript. Use the project leader’s finalized interface for shared screens. The [backend and database specification](../Backend/DEVELOPMENT_SPECIFICATION.md) defines the API.

## Scope

This application lets staff prepare syllabi, extract course learning outcomes (CLOs), review them against the source, and save the confirmed results. The system will map confirmed CLOs to program learning outcomes when backend mapping is available.

Reuse existing visual patterns and components for both roles. Use the prototype's white and navy styling, sidebar, course cards, workspace tabs, and light/dark preferences. Preserve the rounded dropdown panels with space below the trigger, padded options, and an active selection indicator.

## Screens and navigation

| Screen | Lecturer | Program Coordinator |
|---|---|---|
| Sign in | Shared email/password form | Shared email/password form |
| Course Overview | Unavailable | Landing page with program metrics and course creation |
| Course Workspace | Directory and details for assigned offerings | Directory and details for courses in their program |
| Extractor | Scoped to assigned courses | Shared screen with courses in their program |
| Setup and Manage my courses | Choose, create, or remove own course associations | Unavailable |
| Mapper | Disabled | Disabled |
| Activities | Hidden and route unavailable | Keep existing read-only activity screen |
| Account & Preference | Account details and personal theme controls | Account details and personal theme controls |

Routes are `/sign-in`, `/setup/courses`, `/manage-courses`, `/course-overview`, `/course-workspace`, `/course-workspace/:courseId`, `/extractor?courseId=…`, `/activities`, and `/account`. Workspace and extractor IDs identify a course offering in a specific academic period.

On load, restore the session before rendering protected content. First-time lecturers go to Setup. Returning lecturers land in Course Workspace. One offering opens directly and retains a directory link. Coordinators go to Course Overview. Clear cached account data on sign-out or expiry, and show a message for invalid credentials or unavailable course links. See [integration readiness](INTEGRATION_READINESS.md) for the server authorization and course provisioning requirements.

## Academic period controls

Keep these fields distinct across forms and filters.

| Field | Example | Rule |
|---|---|---|
| Academic year | 2026–2027 | A teaching cycle returned by the backend |
| Study year | Year 2 | Year of the degree program |
| Term | Term 3 | Depends on study year |

Study Year 1 offers Terms 1–2, Year 2 offers Terms 1–3, Year 3 offers Terms 1–2, and Year 4 offers Term 1. Load valid combinations from `GET /api/academic-periods`. When the period changes, clear a term or course selection if it is no longer valid. In a filter toolbar, reset an invalid term to **All terms**. In a form, require a specific valid term. Include the academic year, study year, and term next to each course in selectors and detail headers, so a course code can safely appear in several years.

## Lecturer course access

Lecturers select existing offerings by backend academic period. Every row must be completed or removed, and selections must be unique. First-time setup requires one or more offerings. Returning lecturers can clear their list. Lecturers create missing courses within the selected row’s period and save associations separately. Both roles can create offerings in their own program. Only coordinators edit saved metadata.

## Course Overview and Course Workspace

Keep the coordinator's **Course Overview** cards and progress chart. Add Academic Year to the existing study year, term, status, and search controls. Compute the list and statistics from the same selection with `GET /api/courses` and `GET /api/courses/overview`. The latter returns counts for total courses, syllabus availability, courses with confirmed CLOs, individual confirmed CLOs, and distinct term numbers across all filtered offerings. Show **New Course** and reuse the course form. Require 1–10 credits in half-credit steps and 1–300 whole study hours, matching the reference prototype. Only coordinators can edit saved course metadata through the application. The coordinator has no controls to change course selections for lecturers.

Keep **Course Workspace** as a directory plus a course detail view. It opens from the sidebar or from a Course Overview card. Keep alphabetical ordering and the search and period filters. Lecturers can browse assigned offerings and open them in the Extractor.

Reuse the existing sections for course details, syllabus, confirmed CLOs, drafts, and history. Authorized lecturers sharing an offering see the same current syllabus, saved draft, and confirmed CLOs in the Extractor. Provide a clear empty state when the current syllabus has no saved draft or confirmed CLOs. History and exports stay tied to the course and syllabus version used. Prefill the coordinator's metadata form and keep the record's academic period fixed.

## Extractor and CLO review

1. Choose an accessible course offering or arrive with it preselected from Course Workspace. Show the full academic period and allow one PDF or DOCX per submission.
2. Submit the file using `POST /api/courses/:courseId/syllabi`, then start extraction using `POST /api/syllabi/:syllabusId/extractions`. Poll `GET /api/extractions/:extractionId` while the server is processing. Show the current phase and clear feedback for unreadable files, no outcomes found, invalid documents, or processing failure. A failure leaves previous saved work available.
3. Place the authorized syllabus preview beside the extracted CLOs. Show extracted course name and description when available. Both roles can see discrepancies. The saved course metadata remains read-only for lecturers. A coordinator can choose to apply a suggested title or description via the existing metadata editor. Extracted values never replace saved course fields automatically.
4. Let the reviewer edit, add, remove, and reorder CLOs. Show **Save draft**, **Confirm & Save**, **Rescan**, and **Discard changes**. Save Draft and Confirm use their own endpoints and send the revision from the last workspace load. A conflict prompts the reviewer to open the latest saved revision and preserve their unsaved text for comparison. Rescan produces a fresh extraction result. Confirm before replacing unsaved working text with the new result. Discard returns to the last saved version, or to Course Workspace if there is no draft.
5. After confirmation, show **Confirmed CLOs** for the same offering. Show export controls for CSV and JSON on confirmed records. When reopening a saved draft, restore the stored review text, source version, source extraction ID if present, and the latest draft revision. Indicate which syllabus version the user is reviewing. Both authorized roles can cancel the current, active confirmation in Extractor and Workspace. The saved draft reopens at the next revision. Historical views show cancellation details and remain read-only.

## Activities and preferences

Keep Activities for coordinators as a searchable, read-only feed. Use `GET /api/activities`. Use date-only values in Cambodia time. Include the **By user** and **By course** search modes, activity type, and date or date range filters. Show actor, action, affected course and period, and timestamp. List course changes, syllabus uploads, scans, saved drafts, confirmations, cancellations, and exports. Omit sign-ins, page opens, and searches. Reset pagination on a filter change and show a friendly state when no activity matches.

Keep institutional profile fields read-only in **Account & Preference**. Save light/dark preference through `PATCH /api/auth/me/preferences` so it follows the account across sessions. Display the effective theme immediately and restore the previous value if the save fails.

## Integration order and acceptance

1. Implement and verify sign-in, role-specific sidebar, and route rules using one fixture account per role. The app must wait for session hydration before routing.
2. Verify the academic period selectors, coordinator course creation modal, and lecturer course picker. Check that the same course code can be chosen in different academic years without linking to the wrong record.
3. Connect Course Overview, course details, and authorized Extractor options. Verify that the hidden coordinator routes stay unavailable to lecturers and an inaccessible course produces an appropriate message.
4. Connect uploads, progress, source preview, drafts, confirmation, rescan, and exports. Check that two lecturers assigned to one offering see the same saved data and that a concurrent edit produces a refresh prompt.
5. Connect coordinator Activities and both roles' preferences. Verify filters, both themes, keyboard navigation, and role-specific navigation.

Use the request and response fields from the backend specification. Test the upload-to-confirm flow using authorized sample PDF and DOCX syllabi and a mock extraction response before enabling the live provider.
