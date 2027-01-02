/** Data migrations that need code, run by `npm run db:migrate` after the SQL ones. */
import { config } from "dotenv";

const main = async () => {
    config();
    const { withTransaction } = await import("@/db");
    const { migrateRecipeFormat } = await import("@/data-migrations/recipe-format");
    const done = await withTransaction((tx) => migrateRecipeFormat(tx));
    const { migrateRecipeStandardPages } = await import("@/data-migrations/recipe-standard-pages");
    const standardPages = await withTransaction((tx) => migrateRecipeStandardPages(tx));
    console.log(`Recipe standard pages: ${standardPages} updated`);
    const { migrateRecipeLikeButtons } = await import("@/data-migrations/recipe-standard-pages");
    const likeButtons = await withTransaction((tx) => migrateRecipeLikeButtons(tx));
    console.log(`Recipe like button: ${likeButtons} templates updated`);
    console.log(`Recipe format: ${done.entries} recipes, ${done.collections} collections, ${done.pages} pages updated`);
    const { rederiveRecipes } = await import("@/data-migrations/recipe-format");
    const again = await withTransaction((tx) => rederiveRecipes(tx));
    console.log(`Recipe re-derive: ${again.rederived} recipes updated, ${again.skipped} edited by hand and skipped`);
    const { migrateStoredBlocks } = await import("@/data-migrations/stored-blocks");
    const blocks = await withTransaction((tx) => migrateStoredBlocks(tx));
    console.log(`Stored blocks: ${blocks.pages} pages, ${blocks.sharedBlocks} shared blocks updated`);
    const { migrateBlogDesign } = await import("@/data-migrations/block-styles");
    const designs = await withTransaction((tx) => migrateBlogDesign(tx));
    console.log(`Blog design: ${designs} blogs moved from per-page themes`);
};

main().then(() => process.exit(0), (error) => {
    console.error("Data migration failed:", error);
    process.exit(1);
});
