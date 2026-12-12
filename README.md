# Curriculum Mapping System

The CADT Curriculum Mapping System gives lecturers and program coordinators a shared record of course offerings, syllabi, reviewed course learning outcomes (CLOs), and their history. The application runs on the finalized React interface and the Express/MySQL backend.

## Workflow and permissions

| Capability | Lecturer | Program coordinator |
| --- | --- | --- |
| Course access | Select offerings within the program during setup and in **Manage my courses** | View all offerings in the program |
| Create courses and academic periods | Select existing offerings in the program | Create courses and periods from **Courses Overview** |
| Edit course metadata | View only | Edit program courses with the period fixed |
| Course Workspace | Associated courses. A single offering opens directly, with a link back to the directory. | Browse and open program courses |
| Extractor and CLO history | Use the workflow on associated courses | Use the workflow on program courses |
| Courses Overview and Activities | Unavailable | Filtered readiness, distinct term numbers, and a searchable audit feed |
| Account & Preference | Own institutional profile and theme | Own institutional profile and theme |

First-time setup requires at least one complete course selection. If no eligible offerings exist, contact your Program Coordinator. Returning lecturers can clear their selections and remain onboarded. Lecturer associations are self-service. Course filters use academic year, study year, term, readiness, and course code or title.

Open an offering to upload a PDF or DOCX, preview the prepared PDF, run or retry extraction, and save or confirm a revision-checked review. Coordinators can reopen active confirmations in their program, and lecturers can reopen their own. Coordinators see lecturer-confirmed versions in History. Lecturers see their own uploads, extraction runs, saved drafts, and confirmations. Visible versions support previews, downloads, or exports as applicable.

The Extractor shows actual progress through syllabus reading, CLO identification and validation. Multilingual Gemini results show the detected languages and whether translation was applied. Review the proposed English CLOs alongside the original syllabus preview. The result panel shows Backend processing time, original CLO count, AI-estimated precision, recall and F1, and separate source verification when those fields are available. Hover, focus or tap the question icon for the formulas. Editing the draft preserves the original scores. Historical results show the data saved at extraction time, with absent values marked unavailable. [Quality assessment](../Documentation/Implementation/EXTRACTION_QUALITY_ASSESSMENT.md)

Appearance follows the account across sessions. Activities uses Cambodia-local dates. Lecturers can link confirmed CLOs to the selected PLO catalog in Mapper. Coordinators review those mappings and can publish an academic-year snapshot and export its coverage matrix from **Published maps**.

## Local development

In Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`. For example, start Vite with `npm.cmd run dev`.

1. Install the project dependencies with `npm ci` in each repository. Use a Node.js version that meets the installed Vite and Prisma requirements.
2. Configure and run Express against the intended development database. Apply the migrations and provision development accounts and academic periods. See the [backend setup](../Curriculum_Mapping-Backend/README.md#running-the-backend-locally).
3. If you use the backend example configuration, copy the frontend's `.env.example` to `.env` to proxy to port 5001. Set `API_PROXY_TARGET` to your Express origin if you chose a different port. Vite uses port 5000 as the API target when no override is set.
4. Run `npm run dev` in `Frontend/` and open the URL Vite prints. Sign in with a provisioned account. The Vite development proxy forwards same-origin `/api` calls, including the HttpOnly session cookie.
5. Run `npm run lint` and `npm run build` for frontend checks. A deployed frontend and API require a common web origin with `/api` forwarding and HTML fallback for client routes.

Gemini credentials, MySQL credentials, and private storage configuration belong to the backend. DOCX previews use a dedicated Docker converter. A pending DOCX replacement keeps the existing review visible until its preview is ready. Retry a failed preparation from the review without starting a new upload. Storage limits are separate from the daily extraction allowance, and AI mapping input limits leave manual mapping available. See [Resource protection](../Documentation/Security/RESOURCE_PROTECTION.md) and [DOCX sandbox](../Documentation/Security/DOCX_SANDBOX.md).

## Production document headers

Serve only `dist/`, route `/api` to Express on the same HTTPS origin, and retain the HTML fallback for SPA routes. The [HTTPS header include](deploy/https-security-headers.conf) contains the CSP and HSTS policy for an Nginx HTTPS ingress. Include it at the HTTPS server scope and preserve those headers on nested locations. If an existing host uses another configuration format, apply the same policies at the layer that serves the HTML. Keep internal documentation and the archived `design/mockup/` outside the served directory.

Vite production preview uses the same CSP. Ordinary HTTP development and preview omit HSTS. Google Fonts stylesheet and font delivery remain narrowly allowed for the existing typography. App scripts, PDF workers and API connections use the same origin. CSP disallows inline JavaScript and eval.

Frontend environment files are optional. Create a missing local file with `test ! -e .env && install -m 600 .env.example .env`. Keep server credentials in the Backend environment or deployment secret store. Vite exposes variables prefixed with `VITE_` to the browser.
