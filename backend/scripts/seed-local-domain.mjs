import "dotenv/config";
import pg from "pg";

const clientGuid = process.argv[2] || "00000000-0000-4000-8000-000000000001";
const domain = process.argv[3] || "localhost:3000";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: false });
await client.connect();

await client.query(
    `INSERT INTO tenant_domains (client_guid, domain, is_primary, status)
     VALUES ($1, $2, true, 'verified')
     ON CONFLICT (domain) DO UPDATE SET client_guid = EXCLUDED.client_guid, status = 'verified'`,
    [clientGuid, domain]
);

const { rows } = await client.query(
    "SELECT domain, status, is_primary FROM tenant_domains WHERE client_guid = $1",
    [clientGuid]
);

await client.end();
