// Test bootstrap: dummy env + in-memory Postgres (PGlite) with the real migrations.
// Usage: `import { ready, makeTenant } from './setup'; before(() => ready);` then
// dynamically import app modules inside tests (or after `await ready`).
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/index";

Object.assign(process.env, {
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
    AUTH_SECRET: "x".repeat(40),
    AUTH_GOOGLE_ID: "dummy",
    AUTH_GOOGLE_SECRET: "dummy",
    DATABASE_URL: "postgres://dummy:dummy@127.0.0.1:1/dummy",
    R2_ACCESS_KEY_ID: "dummy",
    R2_SECRET_ACCESS_KEY: "dummy",
    R2_ACCOUNT_ID: "dummy",
    R2_BUCKET_NAME: "dummy",
    R2_PUBLIC_DOMAIN: "https://cdn.example.test",
});

export const client = new PGlite();
export const testDb = drizzle(client, { schema });
(globalThis as { __BLOX_TEST_DB__?: unknown }).__BLOX_TEST_DB__ = testDb;

/** Applies the real migrations. Await once at the top of each test file (before importing app modules). */
export const ready = migrate(testDb, { migrationsFolder: path.join(process.cwd(), "src/drizzle") });

/** Creates a tenant row and returns its client guid. */
export const makeTenant = async (email: string): Promise<string> => {
    const [row] = await testDb.insert(schema.tenantsTable).values({ adminEmail: email }).returning();
    return row.clientGuid;
};

/** Closes the in-memory database so the test process can exit promptly. */
export const closeDb = () => client.close();
