# Run Curriculum Mapping locally

Use both checkouts side by side as `Backend/` and `Frontend/`. The commands below use Bash or Zsh on macOS or Linux and Node.js 24 or later. The Backend and Frontend run with npm. Docker runs the DOCX converter and can also provide the local MySQL database.

| Service | Where to open it |
| --- | --- |
| Application | [http://127.0.0.1:5173](http://127.0.0.1:5173) |
| Backend health | [http://127.0.0.1:5001/api/health](http://127.0.0.1:5001/api/health) |
| Swagger | [http://127.0.0.1:5001/api/docs/](http://127.0.0.1:5001/api/docs/) |

## 1. Prepare MySQL and the Backend

Use your existing local development MySQL database if you have one. For a fresh local fixture, start Docker Desktop or Docker Engine and run this once:

```sh
docker run -d --name curriculum-mysql-dev \
  -p 127.0.0.1:3307:3306 \
  -e MYSQL_ALLOW_EMPTY_PASSWORD=yes \
  -e MYSQL_DATABASE=curriculum_mapping_dev \
  -v curriculum-mysql-dev:/var/lib/mysql \
  mysql:8.4
```

This fixture uses an empty root password, publishes MySQL only on loopback, and keeps its data in a named volume. On later runs, use `docker start curriculum-mysql-dev`. Check `docker logs --tail 20 curriculum-mysql-dev` for MySQL readiness before migrating.

Open a terminal in `Backend/`:

```sh
npm ci
if [ ! -e .env ]; then install -m 600 .env.example .env; fi
```

Edit `Backend/.env`. Use your local database URL, or use the following URL if you started the Docker fixture. Generate a value for `JWT_SECRET` with `openssl rand -hex 32` and paste it into the file.

```dotenv
DATABASE_URL=mysql://root@127.0.0.1:3307/curriculum_mapping_dev
PORT=5001
JWT_SECRET=replace-with-the-generated-value
EXTRACTION_PROVIDER=mock
EXTRACTION_MOCK_MODE=sample
```

Mock extraction lets you test uploads, previews, and CLO review without a Gemini key. AI Mapper suggestions require a Gemini key in the Backend environment. Manual mapping is available with the mock setup.

For live extraction, set `EXTRACTION_PROVIDER=gemini` and `GEMINI_API_KEY` in `Backend/.env`. Use the project’s configured `GEMINI_MODEL`. Restart the Backend after changing these settings.

With MySQL ready and the Backend stopped, run these commands against your local development database. Run them on an existing checkout as well as a fresh one after pulling the Phase 4C changes.

```sh
npm run db:migrate -- --config prisma7.config.ts
npm run build
```

The migration `20261213090000_extraction_admission_guard` preserves existing extraction jobs and daily usage records. The updated Backend requires it before accepting new extraction jobs. There is no need to reseed an existing database.

For a fresh fixture, seed the demo courses and accounts. Enter a local password of at least 12 characters at the prompt, then use it to sign in as `lecturer@example.edu` or `coordinator@example.edu`. Skip the seed if you already have development accounts and courses.

```sh
(
  printf 'Choose a fixture password (12+ characters): '
  read -rs fixture_password
  printf '\n'
  SEED_PASSWORD="$fixture_password" npm run db:seed
)
```

### Create a local Program Coordinator account

With MySQL running, paste this block into a terminal in `Backend/` after the migration and build above. It prompts for an unused email, a display name, and a password of at least 12 characters. The password stays hidden while you type.

```sh
(
  printf 'New coordinator email: '
  read -r coordinator_email
  printf 'Display name: '
  read -r coordinator_name
  printf 'New password (12+ characters): '
  read -rs coordinator_password
  printf '\n'

  PROVISION_PASSWORD="$coordinator_password" npm run user:provision -- \
    PROGRAM_COORDINATOR "$coordinator_email" "$coordinator_name" CS "Computer Science"
)
```

When you see `Account provisioned.`, sign in with the email and password you entered. The example uses the local Computer Science program. For another program, replace `CS` and `"Computer Science"` with its existing code and name. The command uses the database configured for the Backend.

## 2. Start the Backend

For PDF uploads and manual CLO entry, run `npm run dev` in `Backend/`.

For Word uploads, stop any Backend already running on port 5001 with Ctrl+C in its terminal. Start Docker and paste the whole block below into a terminal in `Backend/`. It starts the converter and Backend together, so both use the same private socket. Keep this terminal open while using the app.

```sh
(
  set -e
  docker_endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}')
  if [ "${docker_endpoint#unix://}" = "$docker_endpoint" ]; then
    printf 'Select a local Docker context with a Unix socket and retry.\n' >&2
    exit 1
  fi

  export DOCX_DOCKER_SOCKET="${docker_endpoint#unix://}"
  docx_image=curriculum-docx-converter:phase2b2
  docker --host "$docker_endpoint" build --load --tag "$docx_image" docker/docx
  docker --host "$docker_endpoint" image inspect --format '{{.Id}}' "$docx_image"

  socket_dir=$(mktemp -d /tmp/cm-docx.XXXXXXXX)
  export DOCX_CONVERTER_SOCKET="$socket_dir/converter.sock"
  node dist/scripts/docx-runner.js &
  docx_runner_pid=$!
  stop_docx_runner() {
    kill "$docx_runner_pid" 2>/dev/null || true
    wait "$docx_runner_pid" 2>/dev/null || true
    rmdir "$socket_dir" 2>/dev/null || true
  }
  trap stop_docx_runner EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM

  for attempt in {1..60}; do
    [ -S "$DOCX_CONVERTER_SOCKET" ] && break
    kill -0 "$docx_runner_pid" 2>/dev/null || break
    sleep 0.25
  done
  if [ ! -S "$DOCX_CONVERTER_SOCKET" ]; then
    printf 'The converter could not start. Check the runner output above.\n' >&2
    exit 1
  fi

  npm run dev
)
```

The block builds the current `Backend/docker/docx/Dockerfile`. Keep the `curriculum-docx-converter:phase2b2` tag because the runner looks up that exact name. The runner starts an isolated container for each conversion. If you override converter or document limits, export them in this terminal before running the block so both processes receive them.

If you already have a healthy converter running in a separate terminal, restart just the Backend with its live socket path. Replace the example below with that path.

```sh
DOCX_CONVERTER_SOCKET=/tmp/cm-docx.EXAMPLE/converter.sock npm run dev
```

## 3. Start the Frontend

Open another terminal in `Frontend/`:

```sh
npm ci
if [ ! -e .env ]; then install -m 600 .env.example .env; fi
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

The example Frontend configuration proxies `/api` to `http://127.0.0.1:5001`. If you already have a Frontend `.env`, check that `API_PROXY_TARGET` matches the Backend port. Open [http://127.0.0.1:5173](http://127.0.0.1:5173) and sign in there.

## Extraction queue and daily allowance

- A **busy extraction service** message means the shared queue is full. The syllabus stays available and the rejected request leaves your daily allowance intact. Wait for a job to finish, then click **Run extraction** on the saved syllabus.
- **Daily extractions** shows the number of attempts remaining. Program Coordinators get 5 per day and lecturers get 3 by default. When you reach zero, wait for the reset at midnight Cambodia time, then retry from the saved syllabus.
- **Daily AI mappings** gives Program Coordinators 5 attempts and lecturers 3 by default. It resets at midnight Cambodia time. Admitted requests count even if Gemini later fails. Manual mapping remains available.
- The Backend defaults to **3 outstanding extraction jobs** across all users, including the active job. For local testing, `EXTRACTION_MAX_OUTSTANDING_JOBS` in `Backend/.env` accepts whole numbers from 1 to 16. Restart the Backend after changing it.

## Quick checks and shutdown

- If sign-in fails to reach the server, run `curl --fail http://127.0.0.1:5001/api/health` and check `API_PROXY_TARGET`.
- If the Backend logs `document_maintenance_deferred` or `extractor_worker_cycle_failed`, check that MySQL is running and run `npx prisma migrate status --config prisma7.config.ts` from `Backend/` to check the configured connection and migration status. Check `http://127.0.0.1:5173/api/health` separately to verify the Frontend proxy.
- If DOCX preparation is unavailable, check that the Backend started through the Word upload block in step 2 and that the terminal shows both the converter listening message and the Backend ready message. If the page offers **Retry upload**, the file still needs to be uploaded. For a saved DOCX with failed preparation, use **Retry DOCX preparation**.
- Stop the Frontend and Backend terminals with Ctrl+C. The Word upload block stops its converter when it exits. If you used the Docker MySQL fixture, run `docker stop curriculum-mysql-dev`. The named volume keeps the fixture data for the next run.
