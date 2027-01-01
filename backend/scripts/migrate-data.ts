/** Data migrations that need code, run by `npm run db:migrate` after the SQL ones. */
import { config } from "dotenv";

const main = async () => {
    config();
    const { withTransaction } = await import("@/db");
    const { migrateRecipeFormat } = await import("@/data-migrations/recipe-format");
    const done = await withTransaction((tx) => migrateRecipeFormat(tx));
    console.log(`Recipe format: ${done.entries} recipes, ${done.collections} collections, ${done.pages} pages updated`);
};

main().then(() => process.exit(0), (error) => {
    console.error("Data migration failed:", error);
    process.exit(1);
});
