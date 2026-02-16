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
export default db