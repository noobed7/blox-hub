import type { BlockTransform } from "./stored-blocks";

/**
 * "Blog Posts" and "Recipe Card" duplicated the recipe list and grid. Stored
 * ones are converted, keeping their content and settings.
 */

type Props = Record<string, unknown>;

// What an untouched block of each kind showed.
const SAMPLE_CARD: Props = {
    title: "Delicious Recipe",
    excerpt: "A wonderful recipe that everyone will love.",
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400",
    category: "Main Course",
    prepTime: "15 min",
    cookTime: "30 min",
    servings: "4",
};

const blogList = (props: Props) => {
    const { layout, posts, ...rest } = props;
    const common = {
        ...rest,
        showImage: props.showImage !== false,
        showDate: props.showDate !== false,
        ...(posts !== undefined ? { recipes: posts } : {}),
    };
    return layout === "grid"
        ? { type: "recipe-grid", props: { ...common, columns: 2 } }
        : { type: "recipe-list", props: { ...common, imagePosition: "left" } };
};

/** "recipe.title" -> "title": the card's field links now fill the grid's first item. */
const itemBinding = (binding: unknown) => {
    const b = binding as { mode?: string; field?: string; fields?: Record<string, string> } | undefined;
    if (b?.mode !== "field") return { mode: "static" };
    const fields = Object.fromEntries(
        Object.entries(b.fields ?? (b.field ? { "recipe.title": b.field } : {}))
            .map(([prop, field]) => [prop.replace(/^recipe\./, ""), field])
    );
    return { mode: "field", fields };
};

const recipeCard = (props: Props) => {
    const { recipe, binding, ...rest } = props;
    return {
        type: "recipe-grid",
        props: {
            ...rest,
            columns: 1,
            showCategory: props.showCategory !== false,
            showExcerpt: props.showExcerpt !== false,
            showMeta: props.showMeta !== false,
            recipes: [{ ...SAMPLE_CARD, ...(recipe as Props | undefined) }],
            binding: itemBinding(binding),
        },
    };
};

export const removedBlocks: BlockTransform = ({ type, props }) => {
    if (type === "blog-list") return blogList(props);
    if (type === "recipe-card") return recipeCard(props);
    return null;
};
