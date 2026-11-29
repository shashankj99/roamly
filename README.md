# Roamly

Roamly is a travel agency website and operations portal. The public site includes package discovery, itineraries, and package enquiries.

## Local development

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open [Roamly in your browser](http://localhost:3000). Use `npm run dev -- --webpack` if the development environment prevents Turbopack’s CSS worker from starting.

## SQLite

Package enquiries use the built-in `node:sqlite` driver. The first database access creates and migrates `.data/roamly.sqlite`. The `.data/` directory is ignored by Git.

For deployment, set `ROAMLY_DB_PATH` to an absolute file path on persistent local storage outside the public directory and deployment output. Give the Node process read and write access to the database and its directory.
