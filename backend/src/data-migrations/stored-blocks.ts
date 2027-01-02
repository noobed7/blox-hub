import { eq } from "drizzle-orm";
import { pagesTable, sharedBlocksTable } from "@/db/index";
import type { DbOrTx } from "@/db";
import type { Component } from "@/types/page";
import { blockVariants } from "./block-variants";
import { blockDefaultTexts } from "./default-texts";
import { removedSettings } from "./removed-settings";
import { removedBlocks } from "./removed-blocks";
import { blockStyles } from "./block-styles";
import { blockSizes } from "./block-sizes";

/**
 * Every stored component tree: page content (drafts and published, including
 * the two-column zones) and shared blocks. Each transform must be idempotent:
 * `npm run db:migrate` runs them every time.
 */

type Props = Record<string, unknown>;
export interface StoredBlock {
    type: string;
    props: Props;
}
/** Returns the new type and props, or null when the block needs no change. */
export type BlockTransform = (block: StoredBlock) => StoredBlock | null;

const TRANSFORMS: BlockTransform[] = [blockVariants, blockDefaultTexts, removedSettings, removedBlocks, blockStyles, blockSizes];
const CHILD_PROPS = ["leftContent", "rightContent"];

const isRecord = (v: unknown): v is Props => typeof v === "object" && v !== null && !Array.isArray(v);

export const transformBlock = (block: StoredBlock, transforms = TRANSFORMS): StoredBlock | null => {
    let current = block;
    for (const transform of transforms) current = transform(current) ?? current;
    return current === block ? null : current;
};

/** Applies the transforms to a component list and its columns; null when nothing changed. */
export const transformContent = (content: unknown, transforms = TRANSFORMS): unknown[] | null => {
    if (!Array.isArray(content)) return null;
    let changed = false;
    const next = content.map((component: unknown) => {
        if (!isRecord(component) || typeof component.type !== "string") return component;
        const props = isRecord(component.props) ? component.props : {};
        const own = transformBlock({ type: component.type, props }, transforms);
        let nextProps = own?.props ?? props;
        let nested = false;
        for (const key of CHILD_PROPS) {
            const inner = transformContent(nextProps[key], transforms);
            if (inner) {
                nextProps = { ...nextProps, [key]: inner };
                nested = true;
            }
        }
        if (!own && !nested) return component;
        changed = true;
        return { ...component, type: own?.type ?? component.type, props: nextProps };
    });
    return changed ? next : null;
};

export const migrateStoredBlocks = async (tx: DbOrTx) => {
    const done = { pages: 0, sharedBlocks: 0 };
    for (const page of await tx.select().from(pagesTable)) {
        const content = transformContent(page.content);
        if (!content) continue;
        await tx.update(pagesTable).set({ content: content as Component[] }).where(eq(pagesTable.id, page.id));
        done.pages++;
    }
    for (const row of await tx.select().from(sharedBlocksTable)) {
        const next = transformBlock({ type: row.type, props: row.props });
        // Unpublished changes are the same block in the same format.
        const draft = row.draftProps ? transformBlock({ type: row.type, props: row.draftProps }) : null;
        if (!next && !draft) continue;
        await tx.update(sharedBlocksTable)
            .set({
                ...(next && { type: next.type, props: next.props }),
                ...(draft && { draftProps: draft.props }),
                updatedAt: new Date(),
            })
            .where(eq(sharedBlocksTable.id, row.id));
        done.sharedBlocks++;
    }
    return done;
};
