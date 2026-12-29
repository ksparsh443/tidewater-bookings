# Tidewater Bookings

Berth bookings for Tidewater Marina: customers reserve a berth, staff confirm it, finance gets a nightly export.

**This is a sample legacy application for assessment demos. It is insecure on purpose. Never deploy it.**

## How it runs today

- One Linux box (`tw-app-01`) runs `node server/app.js` under `forever`.
- MySQL 5.7 on `tw-db-01`.
- Uploaded boat papers are kept in `uploads/` on the same box.
- A nightly job inside the web process writes the finance export to `/home/tidewater/exports/`.

## Run it

```
npm install
node server/app.js
```

The app listens on port 3000.

Configuration comes from the environment: `DB_PASSWORD` (required), and optionally
`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME`. For `docker compose`, also set
`MYSQL_ROOT_PASSWORD`.
