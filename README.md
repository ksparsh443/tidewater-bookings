# Tidewater Bookings

Berth bookings for Tidewater Marina: customers reserve a berth, staff confirm it, finance gets a nightly export.

**This is a sample legacy application for assessment demos. It is insecure on purpose. Never deploy it.**

## How it runs today

- One Linux box (`tw-app-01`) runs `node server/app.js` under `forever`.
- MySQL 5.7 on `tw-db-01`.
- Uploaded boat papers are kept in `uploads/` on the same box.
- A nightly job inside the web process writes the finance export to `/home/tidewater/exports/`.

## Run it

Configuration comes from environment variables; see `.env.example`.

```
npm ci
npm run migrate        # applies migrations/*.sql
npm start              # listens on $HOST:$PORT (default 0.0.0.0:3000)
```

Locally, `docker compose up` starts the app with MySQL and Azurite (blob storage emulator).

## Running on an Azure VM

- Uploaded papers and finance exports go to Azure Blob Storage (`PAPERS_CONTAINER`,
  `EXPORTS_CONTAINER`). Set `AZURE_STORAGE_ACCOUNT_URL` and give the VM's managed identity
  "Storage Blob Data Contributor" on the account; nothing is kept on the VM's disk.
- Put the environment in `/etc/tidewater/bookings.env` (secrets from Key Vault) and install the
  units in `deploy/systemd/`: `tidewater-bookings.service` runs the web server and
  `tidewater-finance-export.timer` runs the nightly export (`npm run export:finance`) at 02:00
  outside the web process.
- Health: `GET /healthz` (liveness) and `GET /readyz` (checks the database). The server drains
  and exits cleanly on SIGTERM.
- The app is stateless (logins use JWTs, no server-side sessions), so it can run on several VMs
  behind a load balancer.
