import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '@/src/db/index'

// Decide whether to negotiate SSL. Local Postgres usually doesn't support it,
// so forcing SSL throws "The server does not support SSL connections".
const shouldUseSsl = (): boolean => {
    const explicit = process.env.DATABASE_SSL?.toLowerCase();
    if (explicit === "true") return true;
    if (explicit === "false") return false;

    const url = process.env.DATABASE_URL ?? "";
    if (/[?&]sslmode=(require|verify-ca|verify-full)/i.test(url)) return true;
    if (/[?&]sslmode=disable/i.test(url)) return false;

    return process.env.NODE_ENV === "production";
};

const useSsl = shouldUseSsl();

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL!,
    ssl: useSsl
        ? { rejectUnauthorized: process.env.NODE_ENV === "production" }
        : false,
});

const db = drizzle(pool, { schema });

export type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const withTransaction = <T>(fn: (tx: DbOrTx) => Promise<T>): Promise<T> => {
    return db.transaction(fn);
};

export default db