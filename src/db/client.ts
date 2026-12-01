import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and fill it in, or run with Docker Compose.",
    );
  }
  return drizzle(postgres(url, { max: 10 }), { schema });
}

// One connection pool per process, reused across hot reloads in development.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

/** The database is opened on first use, so building the app needs no database. */
export function getDb() {
  globalForDb.db ??= createDb();
  return globalForDb.db;
}
