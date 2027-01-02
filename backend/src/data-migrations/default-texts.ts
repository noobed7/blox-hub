import type { BlockTransform } from "./stored-blocks";

/**
 * Texts that used to be saved into blocks as defaults. A stored value is
 * removed only when it is exactly the old default, so the block follows the
 * site language; anything the owner wrote stays.
 */
const OLD_DEFAULTS: Record<string, Record<string, string[]>> = {
    "share-buttons": { title: ["Share this:", "Сподели:"] },
    "comments-section": { title: ["Comments", "Коментари"] },
    "contact-form": {
        title: ["Get in touch", "Пиши ми"],
        subtitle: ["Have a question? Send us a message.", "Имаш въпрос или предложение? Изпрати ми съобщение."],
        buttonText: ["Send message", "Изпрати"],
    },
    hero: { title: ["Welcome to Our Blog"], subtitle: ["Discover amazing content and stories"] },
    newsletter: {
        title: ["Sign up for email updates", "Subscribe"],
        subtitle: ["Get the latest recipes delivered to your inbox"],
        buttonText: ["Sign Up"],
        placeholder: ["Enter your email", "Email"],
    },
    "page-header": { title: ["Page Title"] },
    "recipe-details": {
        ingredientsTitle: ["Необходими продукти"],
        stepsTitle: ["Начин на приготвяне"],
        notesTitle: ["Бележки"],
    },
    "post-meta": { author: ["Author name"], date: ["January 6, 2025"], category: ["Category"] },
};

export const blockDefaultTexts: BlockTransform = ({ type, props }) => {
    const defaults = OLD_DEFAULTS[type];
    if (!defaults) return null;
    const stale = Object.keys(defaults).filter((key) => defaults[key].includes(props[key] as string));
    if (!stale.length) return null;
    return { type, props: Object.fromEntries(Object.entries(props).filter(([key]) => !stale.includes(key))) };
};
