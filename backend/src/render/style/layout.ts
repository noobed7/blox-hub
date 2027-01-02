/**
 * Sizes of pictures and cards, shared by the public renderer and the builder so
 * the two cannot drift. The size settings become the --bf-* variables (see
 * compile.ts); each class falls back to its block's default when a variable is
 * unset: full width on phones, a moderate size on computers. Classes must stay
 * literal for Tailwind.
 */
import type { NumberProp } from "./registry";

export const LAYOUT = {
    categoryGrid: "grid justify-center gap-[var(--bf-gap,0.75rem)] sm:gap-[var(--bf-gap,1rem)] p-4 [grid-template-columns:repeat(var(--bf-row,2),minmax(0,var(--bf-item,4000px)))] md:[grid-template-columns:repeat(var(--bf-row,3),minmax(0,var(--bf-item,280px)))]",
    categoryImage: "w-full object-cover h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)]",
    categoryTile: "h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)]",
    recipeGrid: "grid justify-center gap-[var(--bf-gap,1rem)] sm:gap-[var(--bf-gap,1.5rem)] p-4 [grid-template-columns:repeat(var(--bf-row,1),minmax(0,var(--bf-item,4000px)))] md:[grid-template-columns:repeat(var(--bf-row,3),minmax(0,var(--bf-item,300px)))]",
    recipeImage: "w-full object-cover h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)]",
    gallery: "grid justify-center gap-[var(--bf-gap,1rem)] p-4 [grid-template-columns:repeat(var(--bf-row,2),minmax(0,var(--bf-item,4000px)))] md:[grid-template-columns:repeat(var(--bf-row,4),minmax(0,var(--bf-item,220px)))]",
    galleryTile: "h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,1)]",
    list: "flex flex-col gap-[var(--bf-gap,2rem)] p-4",
    listImageLeft: "w-full max-w-[var(--bf-item,4000px)] h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)] sm:w-[var(--bf-item,12rem)] sm:[aspect-ratio:var(--bf-ratio,1)]",
    listImageTop: "w-full max-w-[var(--bf-item,4000px)] md:max-w-[var(--bf-item,36rem)] h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)]",
    popularList: "flex flex-col gap-[var(--bf-gap,0.75rem)]",
    thumbnail: "block flex-shrink-0 overflow-hidden aspect-square w-[var(--bf-item,3rem)] rounded-[var(--bf-round,0.25rem)]",
    sidebarPhoto: "aspect-square w-[var(--bf-item,6rem)] max-w-full rounded-[var(--bf-round,9999px)]",
    authorPhoto: "aspect-square w-[var(--bf-item,5rem)] max-w-full rounded-[var(--bf-round,9999px)]",
    logo: "h-[var(--bf-h,2rem)] max-w-full",
    imageBlock: "w-[var(--bf-img-w,100%)] max-w-[var(--bf-item,4000px)] md:max-w-[var(--bf-item,28rem)] h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,auto)] object-cover",
    newsletterImage: "w-[var(--bf-img-w,100%)] max-w-[var(--bf-item,20rem)] h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,4/3)]",
    hero: "flex flex-col justify-center min-h-[var(--bf-h,0px)]",
    textImages: "[&_img]:h-auto [&_img]:w-[var(--bf-img-w,auto)] [&_img]:max-w-[min(100%,var(--bf-item,36rem))]",
    recipePhoto: "grid w-[var(--bf-img-w,100%)] gap-[var(--bf-gap,0.75rem)] [grid-template-columns:minmax(0,var(--bf-item,4000px))] md:[grid-template-columns:minmax(0,var(--bf-item,36rem))]",
    recipePhotos: "grid w-[var(--bf-img-w,100%)] gap-[var(--bf-gap,0.75rem)] [grid-template-columns:repeat(var(--bf-row,1),minmax(0,var(--bf-item,4000px)))] md:[grid-template-columns:repeat(var(--bf-row,2),minmax(0,var(--bf-item,18rem)))]",
    recipePhotoImage: "w-full rounded-lg object-cover h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,auto)]",
    recipeStepImage: "w-[var(--bf-img-w,100%)] max-w-[var(--bf-item,4000px)] md:max-w-[var(--bf-item,28rem)] rounded-lg object-cover h-[var(--bf-h,auto)] [aspect-ratio:var(--bf-ratio,auto)]",
    recipeVideo: "w-[var(--bf-img-w,100%)] max-w-[var(--bf-item,4000px)] md:max-w-[var(--bf-item,40rem)]",
} as const;

/** The values the Small, Medium, Large and Extra large buttons of a block fill in. */
export interface SizePresets {
    /** Computer setting; its phone pair is the same name with "Phone". */
    prop: Extract<NumberProp, "itemWidth" | "imageWidth" | "imageHeight">;
    computer: [number, number, number, number];
    phone: [number, number, number, number];
}
const presets = (prop: SizePresets["prop"], computer: SizePresets["computer"], phone = computer): SizePresets => ({ prop, computer, phone });

const SHARE = presets("imageWidth", [40, 60, 80, 100], [50, 70, 85, 100]);
const CARDS = presets("itemWidth", [220, 300, 420, 1600], [120, 200, 280, 1600]);

export const SIZE_PRESETS: Record<string, SizePresets> = {
    header: presets("imageHeight", [24, 32, 40, 48]),
    hero: presets("imageHeight", [280, 400, 520, 680], [220, 300, 400, 520]),
    "text-block": SHARE,
    "image-block": SHARE,
    "image-gallery": presets("itemWidth", [160, 220, 320, 1600], [100, 160, 240, 1600]),
    "category-cards": CARDS,
    "recipe-grid": CARDS,
    "recipe-list": presets("itemWidth", [128, 192, 280, 420], [160, 240, 320, 1600]),
    "popular-recipes": presets("itemWidth", [36, 48, 64, 88]),
    sidebar: presets("itemWidth", [72, 96, 128, 176]),
    newsletter: SHARE,
    "author-bio": presets("itemWidth", [64, 80, 112, 144]),
    "recipe-details": SHARE,
};

/** What an untouched block shows, so the builder can mark the current choice. */
export const LAYOUT_DEFAULTS: Record<string, { ratio?: number; photoShape?: string; perRowPhone?: number; perRow?: number }> = {
    "category-cards": { ratio: 1.33, perRowPhone: 2, perRow: 3 },
    "recipe-grid": { ratio: 1.33, perRowPhone: 1, perRow: 3 },
    "image-gallery": { ratio: 1, perRowPhone: 2, perRow: 4 },
    "recipe-details": { perRowPhone: 1, perRow: 2 },
    "popular-recipes": { photoShape: "rounded" },
    sidebar: { photoShape: "circle" },
    "author-bio": { photoShape: "circle" },
};
