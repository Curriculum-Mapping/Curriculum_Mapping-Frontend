# Curriculum Mapping System Phase 1 Frontend Specification

CADT Capstone Project

Build one React application for Lecturers and Program Coordinators using React, Vite, and TypeScript. Use the team's prototype, public/mockup/curriculum_mapping_prototype.html, as the visual reference for the coordinator interface and the shared screens. Apply the updated permissions and workflow in this specification where the prototype reflects earlier decisions. The [backend and database specification](Curriculum_Mapping_Phase_1_Backend_Database_Specification.md) defines the API.

## Scope

Phase 1 lets staff prepare syllabi, extract course learning outcomes (CLOs), review them against the source, and save the confirmed results. This review checks the extraction. Validation of curriculum mappings to competencies belongs to the later mapping design. In both sidebars, place a disabled **Mapper** item immediately below **Extractor**. Give it the accessible status **Coming later** and leave it without a destination.

Reuse existing visual patterns and components for both roles. Implement the lecturer setup screen directly in React. Use the prototype's white and navy styling, sidebar, course cards, workspace tabs, and light/dark preferences. Preserve the rounded dropdown panels with space below the trigger, padded options, and an active selection indicator.

## Screens and navigation

| Screen | Lecturer | Program Coordinator |
|---|---|---|
| Sign in | Shared email/password form | Shared email/password form |
| First sign-in setup | Shown until the backend has saved the first course selection | Skipped |
| Course Overview | Hidden and route unavailable | Landing page with metrics and course list |
| Course Workspace | Landing page after setup. Directory and course switcher contain their selected courses | Directory and course switcher contain all courses in their program |
| Extractor | Reuse shared screen with selected courses as options | Reuse shared screen with courses in their program as options |
| Mapper | Disabled directly below Extractor | Disabled directly below Extractor |
| Activities | Hidden and route unavailable | Keep existing read-only activity screen |
| Account & Preference | Shared account details and theme controls | Shared account details and theme controls |

Suggested routes are `/sign-in`, `/setup/courses`, `/course-overview`, `/course-workspace`, `/course-workspace/:courseId`, `/extractor?courseId=…`, `/activities`, and `/account`. The workspace and extractor IDs identify a course record for a specific academic period. Route names are internal and the existing navigation structure can be reused.

On load, request `GET /api/auth/me` before rendering protected content. After sign-in, use the server response to choose the destination. A lecturer with `hasCompletedOnboarding: false` goes to setup. A returning lecturer goes to Course Workspace. A coordinator goes to Course Overview. Restore the session on refresh, clear cached account data on sign-out or expiry, and show a message for invalid credentials or unavailable course links. Frontend route guards and hidden buttons shape the experience. Express enforces authorization for every request.

## Academic period controls

Keep these fields distinct across forms and filters.

| Field | Example | Rule |
|---|---|---|
| Academic year | 2026–2027 | A teaching cycle returned by the backend |
| Study year | Year 2 | Year of the degree program |
| Term | Term 3 | Depends on study year |

Study Year 1 offers Terms 1–2, Year 2 offers Terms 1–3, Year 3 offers Terms 1–2, and Year 4 offers Term 1. Load valid combinations from `GET /api/academic-periods`. When the period changes, clear a term or course selection if it is no longer valid. In a filter toolbar, reset an invalid term to **All terms**. In a form, require a specific valid term. Include the academic year, study year, and term next to each course in selectors and detail headers, so a course code can safely appear in several years.

## Lecturer course setup and selection management

1. Render one selection row with Academic Year, Study Year, Term, and Course. Each row stores its own period. Require at least one completed row for first-time setup.
2. After period selection, populate the Course dropdown using `GET /api/course-options?academicPeriodId=…`. Show the course title and code. This selector supplies basic catalog information needed to choose a course.
3. Place **Create Course** below the Course dropdown, aligned right. Open the shared form as a modal with the row's period already selected. Ask for Course Code, Course Title, Credits, Study Hours, and Description. Match the existing prototype by treating Description as optional. Create the course immediately through `POST /api/courses`, refresh the options, and select the returned record in that row. If another user already created it in that period, refresh the list and let the lecturer choose the existing course.
4. **Add another course** adds another row. Allow removal of extra rows and flag duplicate course IDs before submission. **Save and continue** submits the complete selected set to `PUT /api/lecturers/me/courses`. Use the returned profile state to route to Course Workspace. A failed or abandoned setup leaves the server's onboarding flag incomplete.
5. After setup, show **Manage my courses** in the lecturer workspace. Reuse the selection form with current choices filled in. Save updates with the same endpoint. If all selections are removed, show a workspace empty state with a link to manage courses. Past syllabus versions and review work stay attached to the course and remain available to authorized users. Creating a course in the modal adds it to the catalog immediately. The selection form grants access to the course workspace after it is saved successfully.

## Course Overview and Course Workspace

Keep the coordinator's **Course Overview** cards and progress chart. Add Academic Year to the existing study year, term, status, and search controls. Compute the list and statistics from the same selection with `GET /api/courses` and `GET /api/courses/overview`. The latter returns counts for total courses, syllabus availability, courses with confirmed CLOs, and individual confirmed CLOs. Show **New Course** and reuse the course form. Require 1–10 credits in half-credit steps and 1–300 whole study hours, matching the reference prototype. Only coordinators can edit saved course metadata through the application. The coordinator has no controls to change course selections for lecturers.

Keep **Course Workspace** as a directory plus a course detail view. It opens from the sidebar or directly from a Course Overview card. On the directory, keep alphabetical ordering and the existing search and period filters. For lecturers, list only their selected courses. Opening a card preselects it in the detail header. The header's course dropdown switches among accessible courses and updates the URL. If only one course is available, show it directly when opening the directory. If several are available, show the directory so the lecturer can choose. When switching, reset the detail tab to Syllabus.

Reuse the existing sections for course details, syllabus, confirmed CLOs, drafts, and history. Display code, title, credits, hours, and description as read-only for lecturers, including on a course they created. Authorized lecturers sharing an offering see the same syllabus versions, latest saved draft, and confirmed CLOs. Provide a clear empty state when the current syllabus has no saved draft or confirmed CLOs. History and exports stay tied to the course and syllabus version used. Where the coordinator can edit metadata, prefill the form with the saved values and keep the record's academic period fixed.

## Extractor and CLO review

1. Choose an accessible course offering or arrive with it preselected from Course Workspace. Show the full academic period and allow one PDF or DOCX per submission.
2. Submit the file using `POST /api/courses/:courseId/syllabi`, then start extraction using `POST /api/syllabi/:syllabusId/extractions`. Poll `GET /api/extractions/:extractionId` while the server is processing. Show the current phase and clear feedback for unreadable files, no outcomes found, invalid documents, or processing failure. A failure leaves previous saved work available.
3. Place the authorized syllabus preview beside the extracted CLOs. Show extracted course name and description when available. Both roles can see discrepancies. The saved course metadata remains read-only for lecturers. A coordinator can choose to apply a suggested title or description via the existing metadata editor. Extracted values never replace saved course fields automatically.
4. Let the reviewer edit, add, remove, and reorder CLOs. Show **Save draft**, **Confirm & Save**, **Rescan**, and **Discard changes**. Save Draft and Confirm use their own endpoints and send the revision from the last workspace load. A conflict prompts the reviewer to open the latest saved revision and preserve their unsaved text for comparison. Rescan produces a fresh extraction result. Confirm before replacing unsaved working text with the new result. Discard returns to the last saved version, or to Course Workspace if there is no draft.
5. After confirmation, return to the same Course Workspace and open **Confirmed CLOs**. Show export controls for CSV and JSON on confirmed records. When reopening a saved draft, restore the stored review text, source version, source extraction ID if present, and the latest draft revision. Indicate which syllabus version the user is reviewing.

## Activities and preferences

Keep Activities for coordinators as a searchable, read-only feed. Use `GET /api/activities`. Use date-only values in Cambodia time. Include the **By user** and **By course** search modes, activity type, and date or date range filters. Show actor, action, affected course and period, and timestamp. List course changes, syllabus uploads, scans, saved drafts, confirmations, and exports. Omit sign-ins, page opens, and searches. Reset pagination on a filter change and show a friendly state when no activity matches.

Keep institutional profile fields read-only in **Account & Preference**. Save light/dark preference through `PATCH /api/auth/me/preferences` so it follows the account across sessions. Display the effective theme immediately and restore the previous value if the save fails.

## Integration order and acceptance

1. Implement and verify sign-in, role-specific sidebar, and route rules using one fixture account per role. The app must wait for session hydration before routing.
2. Implement the academic period selectors, first sign-in setup and course creation modal, manage selections, and the course switcher. Verify that the same course code can be chosen in different academic years without linking to the wrong record.
3. Connect Course Overview, course details, and authorized Extractor options. Verify that the hidden coordinator routes stay unavailable to lecturers and an inaccessible course produces an appropriate message.
4. Connect uploads, progress, source preview, drafts, confirmation, rescan, and exports. Check that two lecturers assigned to one offering see the same saved data and that a concurrent edit produces a refresh prompt.
5. Connect Activities and preferences. Verify all filters, both themes, keyboard navigation in menus and modals, and that the disabled Mapper remains visible in both roles.

Use the request and response fields from the backend specification. Test the upload-to-confirm flow using authorized sample PDF and DOCX syllabi and a mock extraction response before enabling the live provider.
