# Production Deployment and Operations

This directory contains the production Docker Compose stack and its deployment
script. The GitHub Actions workflow is
[`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml).

## What is deployed

- Caddy serves the web application and proxies the API and WebSocket over HTTPS.
- Basic authentication protects the site, API and WebSocket with one shared login.
- PostgreSQL and the API are private to the Compose network; PostgreSQL has no
  published host port.
- MQTT is published on port `1883` for devices. The current broker configuration
  uses username/password authentication but does not enable TLS.

The public hostname must resolve to the VPS. Allow inbound ports `80` and `443`
for Caddy and certificate issuance, and allow `1883` only from networks that need
to connect devices. Do not expose PostgreSQL port `5432`.

## Server and secrets

The workflow expects the repository checkout at `/opt/ips/repo`, connects over
SSH as `ubuntu`, and reads its server-side environment from `/opt/ips/.env`.
`deploy.sh` creates `deploy/.env` as a symlink to that file when needed.
The VPS must have Docker Engine and Docker Compose v2 installed, and the checkout
must already exist at the expected path.

Create the environment file from the template, then edit it on the VPS:

```bash
cd /opt/ips/repo
cp deploy/.env.example /opt/ips/.env
chmod 600 /opt/ips/.env
```

Set these values before deploying:

| Variable | Required value |
| --- | --- |
| `DOMAIN` | Public DNS name pointing to the VPS. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database name and unique credentials. |
| `BASIC_AUTH_USER`, `BASIC_AUTH_HASH` | Shared site login and a Caddy password hash. |
| `MQTT_USERNAME`, `MQTT_PASSWORD` | Broker credentials; configure the same values in the firmware release profile. |
| `LOG_LEVEL`, `LOG_FORMAT` | Optional logging settings; defaults are `INFO` and `console`. |

The template's passwords and hash are placeholders, not production credentials.
Generate the password hash with Caddy's `hash-password` command and store the hash
in `BASIC_AUTH_HASH`, not the plaintext password. Keep the hash single-quoted in
`.env` so its `$` characters are preserved. Keep the `.env` file and any backups
outside the repository and restrict access to them.

The deployment workflow also requires the GitHub Actions secrets `DEPLOY_HOST`
and `DEPLOY_SSH_KEY`. The SSH username and host-key fingerprint are configured
in the workflow file.

## Deploy and verify

Deployments are started manually in GitHub Actions using the **Deploy** workflow.
It deploys the newest `master` commit when the commit input is empty. An optional
commit hash must be an ancestor of `master`. Merging a pull request does not
deploy it automatically.

The workflow fetches `master`, checks out the selected commit on the VPS and runs
`deploy/deploy.sh`. Expect service downtime while the stack is rebuilt and
restarted.

After deployment, check the services and API logs from the VPS:

```bash
cd /opt/ips/repo/deploy
docker compose ps
docker compose logs --tail=100 api
```

Open `https://<DOMAIN>` and authenticate. The API health endpoint is
`https://<DOMAIN>/api/health`; it checks the API's database and MQTT dependencies,
but does not verify that any tag or anchor is online. For device setup, see the
[hardware commissioning guide](../docs/hardware/commissioning.md).

## Database backups and data loss warning

**The current deployment script deletes the PostgreSQL data volume on every
deployment.** It runs `docker compose down --volumes api db`, which removes the
`pgdata` volume. The next start creates an empty database. The script does not
restore data from a backup. Treat every deployment and code rollback as
destructive unless you have a separate, verified backup and restore procedure.

To preserve data, make a custom-format dump before deploying. Run this from the
VPS after the stack is running; keep the resulting file outside the repository
and copy it to a protected off-server location:

```bash
cd /opt/ips/repo/deploy
mkdir -p "$HOME/ips-backups"
chmod 700 "$HOME/ips-backups"
umask 077
backup="$HOME/ips-backups/ips-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T db sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  > "$backup"
printf 'Backup saved to %s\n' "$backup"
```

After the deployment has recreated the stack and the new database is healthy,
restore the dump before relying on the service. If you copied the only dump
off-server, first copy it back to the VPS. Replace the example path with the
backup you created:

```bash
cd /opt/ips/repo/deploy
backup="$HOME/ips-backups/ips-<timestamp>.dump"
docker compose stop api
docker compose exec -T db sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore --exit-on-error --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < "$backup"
docker compose start api
docker compose ps
```

Confirm the API is healthy and verify important data before considering the
restore complete. Keep more than one protected backup; a dump stored only on the
VPS will not protect against loss of that server. The backend currently creates
missing tables at startup but does not migrate existing tables; see the
[backend database notes](../backend/README.md).

## Rollback

Use the **Deploy** workflow with an older commit hash that is still in `master`.
The deployment script still removes the database volume, so follow the backup
and restore procedure above if data must be retained. A code rollback alone does
not recover database contents.
