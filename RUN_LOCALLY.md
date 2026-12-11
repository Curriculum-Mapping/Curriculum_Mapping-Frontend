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

With MySQL ready, run the migration and build:

```sh
npm run db:migrate
npm run build
```

For a fresh fixture, seed the demo courses and accounts. Enter a local password of at least 12 characters at the prompt, then use it to sign in as `lecturer@example.edu` or `coordinator@example.edu`. Skip the seed if you already have development accounts and courses.

```sh
printf 'Choose a fixture password (12+ characters): '
read -rs SEED_PASSWORD
printf '\n'
SEED_PASSWORD="$SEED_PASSWORD" npm run db:seed
unset SEED_PASSWORD
```

## 2. Start the DOCX converter when you need Word uploads

PDF uploads and manual CLO entry work with the Backend alone. For DOCX previews, open a separate terminal in `Backend/` and keep it running:

```sh
docker build -t curriculum-docx-converter:phase2b2 docker/docx

socket_dir=$(mktemp -d /tmp/cm-docx.XXXXXXXX)
export DOCX_CONVERTER_SOCKET="$socket_dir/converter.sock"
docker_endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}')
export DOCX_DOCKER_SOCKET="${docker_endpoint#unix://}"
printf 'DOCX_CONVERTER_SOCKET=%s\n' "$DOCX_CONVERTER_SOCKET"

npm run docx:runner
```

The runner starts an isolated container for each admitted conversion. The command above uses the Unix socket from your active local Docker context. Copy the printed `DOCX_CONVERTER_SOCKET=...` line for the next step. If you override document or converter limits, use the same values in both terminals. The runner reads its shell environment.

## 3. Start the Backend and Frontend

In the Backend terminal, run `npm run dev`. If you started the DOCX runner, prefix the command with the exact line it printed:

```sh
DOCX_CONVERTER_SOCKET=/tmp/cm-docx.EXAMPLE/converter.sock npm run dev
```

Replace the example path with the printed path. Restart the Backend with the new path if you restart the converter using a newly created directory.

Open another terminal in `Frontend/`:

```sh
npm ci
if [ ! -e .env ]; then install -m 600 .env.example .env; fi
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

The example Frontend configuration proxies `/api` to `http://127.0.0.1:5001`. If you already have a Frontend `.env`, check that `API_PROXY_TARGET` matches the Backend port. Open [http://127.0.0.1:5173](http://127.0.0.1:5173) and sign in there.

## Quick checks and shutdown

- If sign-in fails to reach the server, run `curl --fail http://127.0.0.1:5001/api/health` and check `API_PROXY_TARGET`.
- If DOCX preparation is unavailable, check that the runner printed its listening message and that the Backend uses the same socket. Once the runner is available, use **Retry DOCX preparation** in the application.
- Stop the Frontend, Backend, and converter terminals with Ctrl+C. If you used the Docker MySQL fixture, run `docker stop curriculum-mysql-dev`. The named volume keeps the fixture data for the next run.
