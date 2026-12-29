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

Requires Node.js 22.

Configuration comes from the environment (fill it from your secret store):
`DB_PASSWORD`, `JWT_SECRET` and `SESSION_SECRET` are required; `DB_HOST`,
`DB_PORT`, `DB_USER`, `DB_NAME` and `DB_SSL_CA` (path to a PEM CA bundle for the
database's TLS certificate) are optional. For `docker compose`, also set
`MYSQL_ROOT_PASSWORD`.

Before deploying this version, apply `migrations/001_staff_password_hash.sql`:
staff passwords move from MD5 to scrypt as each user next signs in.
