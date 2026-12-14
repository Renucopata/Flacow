# Flacow

A phone web app to track training and food. Works without signal in the gym and can be added to the home screen.

## Try it

Needs Node 24.

```
npm install
npm run dev
```

Open http://localhost:5173, or the "Network" address it prints from a phone on the same wifi. No database or mail server is needed: data goes in `.data/`, and the sign-in code appears on the screen. Delete `.data/` to start over.

| Command | What it does |
| --- | --- |
| `npm run dev` | Server and app, reloading as you edit |
| `npm run preview` | The built app at http://localhost:3000, including offline use |
| `npm test` | Tests |
| `npm run build` | Type-check and build into `dist/` |
| `npm start` | Run the built app for real (see below) |
| `npm run db:generate` | After changing `server/db/schema.ts`, write the migration |

## Change the look

Everything is in `brand/`:

- `brand.ts`: name, tagline, colours, fonts, corner radius
- `logo.svg`: the logo mark, square with a transparent background
- `fonts.css`: which font files are loaded

App icons, the install screen, the browser bar and the sign-in email follow from these. No other file contains a colour or the app's name.

## Put it online

1. Create a Postgres database and get SMTP details from any mail provider.
2. Copy `.env.example` to `.env` and fill it in.
3. `npm ci && npm run build && npm start`, behind https. Without https, phones won't install the app or open it offline.

The server creates and updates its own tables when it starts. It keeps nothing in memory that matters, so you can run several copies against one database.

## Where things are

```
brand/      the look
shared/     data shapes, checked on both phone and server
server/     API (Hono), sign-in (Better Auth), database (Drizzle, Postgres)
  db/seed/  built-in exercises and foods
src/        the app (React, Tailwind)
  lib/      units, training and nutrition logic, offline queue
  ui/       shared pieces
  features/ train, food, you, auth
```

To add a main section, add a line in `src/tab-bar.tsx` and a route in `src/app.tsx`.

Weights are stored in kg, distances in metres and times in seconds, then shown in each user's units.
