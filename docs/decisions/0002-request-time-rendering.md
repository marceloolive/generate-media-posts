# 2. Render screens at request time

Date: 2026-12-01
Status: accepted

## Context

Next.js 16 enables Cache Components by default. It tries to prerender as much as possible at build time and warns when data is read outside a `<Suspense>` boundary.

Every screen of this app shows live data: posts waiting for approval, statuses that change in seconds, and soon the signed-in person. Nothing is the same for every visitor and every moment. The build must also work without a database, so anyone can build the Docker image.

## Decision

- Every database read in `src/lib/queries.ts` calls `connection()` first, so it runs only at request time.
- Every page wraps its data in `<Suspense>` with a loading state, so navigation never waits on the database.
- The database connection opens on first use (`getDb()`), not when the module loads.
- Nothing is cached with `"use cache"` for now. Caching can be added later where data changes rarely, such as the list of content lines.

## Consequences

- `pnpm build` and the Docker build work without a database.
- Each request queries PostgreSQL. For teams of one to five people this cost is small.
- `<html lang>` is set at build time from `APP_LOCALE`. Changing the language at runtime updates the interface text, but the `lang` attribute keeps the value from the build until the image is rebuilt. This will be fixed when the language becomes a per-person setting.
