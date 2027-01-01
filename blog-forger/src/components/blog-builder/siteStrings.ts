import { useSettings } from "@/hooks/useSettings";

/**
 * The built-in wording the public site uses for empty texts, so the builder
 * preview matches it. Mirrors backend/src/render/i18n.ts (a test checks this).
 */
export const SITE_STRINGS = {
  en: {
    comments: "Comments",
    shareThis: "Share this:",
    shareX: "Share on X",
    shareFacebook: "Share on Facebook",
    copyLink: "Copy link",
    linkCopied: "Link copied",
    shareNative: "Share",
    like: "Like",
    writtenBy: "Written by",
    heroTitle: "Welcome to Our Blog",
    heroSubtitle: "Discover amazing content and stories",
    newsletterTitle: "Sign up for email updates",
    newsletterSubtitle: "Get the latest posts delivered to your inbox",
    newsletterButton: "Sign Up",
    newsletterPlaceholder: "Enter your email",
    contactFormTitle: "Get in touch",
    contactFormSubtitle: "Have a question or a suggestion? Send me a message.",
    contactName: "Your name",
    contactEmail: "Your email",
    contactSubject: "Subject",
    contactMessage: "Your message",
    contactSend: "Send message",
    recipeIngredients: "Ingredients",
    recipeSteps: "Method",
    recipeNotes: "Notes",
    recipePrep: "Prep",
    recipeCook: "Cook",
    recipeServings: "Servings",
    recipeHours: "h",
    recipeMinutes: "min",
    viewRecipe: "View recipe",
  },
  bg: {
    comments: "Коментари",
    shareThis: "Сподели:",
    shareX: "Сподели в X",
    shareFacebook: "Сподели във Facebook",
    copyLink: "Копирай линка",
    linkCopied: "Линкът е копиран",
    shareNative: "Сподели",
    like: "Харесвам",
    writtenBy: "Написано от",
    heroTitle: "Добре дошли в блога",
    heroSubtitle: "Открийте интересно съдържание и истории",
    newsletterTitle: "Абонирайте се за новини по имейл",
    newsletterSubtitle: "Получавайте новите публикации в пощата си",
    newsletterButton: "Запиши се",
    newsletterPlaceholder: "Твоят имейл",
    contactFormTitle: "Пиши ми",
    contactFormSubtitle: "Имаш въпрос или предложение? Изпрати ми съобщение.",
    contactName: "Вашето име",
    contactEmail: "Вашият имейл",
    contactSubject: "Тема",
    contactMessage: "Вашето съобщение",
    contactSend: "Изпрати съобщението",
    recipeIngredients: "Необходими продукти",
    recipeSteps: "Начин на приготвяне",
    recipeNotes: "Бележки",
    recipePrep: "Подготовка",
    recipeCook: "Готвене",
    recipeServings: "Порции",
    recipeHours: "ч",
    recipeMinutes: "мин",
    viewRecipe: "Виж рецептата",
  },
};

export type SiteStrings = (typeof SITE_STRINGS)["en"];

export const siteStrings = (language?: string | null): SiteStrings =>
  (language ?? "").trim().toLowerCase().split(/[-_]/)[0] === "bg" ? SITE_STRINGS.bg : SITE_STRINGS.en;

export const useSiteStrings = (): SiteStrings => siteStrings(useSettings().data?.language);
