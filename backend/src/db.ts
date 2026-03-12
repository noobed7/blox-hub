import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '@/src/db/index'

const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL!,
    ssl: {
        rejectUnauthorized: process.env.NODE_ENV === "production"
            ? true
            : false,
    },
});

const db = drizzle(pool, { schema });

export type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const withTransaction = <T>(fn: (tx: DbOrTx) => Promise<T>): Promise<T> => {
    return db.transaction(fn);
};

export default db