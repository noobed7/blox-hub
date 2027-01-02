/**
 * Public-site localisation: language resolution, built-in UI strings (English
 * and Bulgarian) and settings-driven date formatting. Pure and serialisable so
 * it can be used by server and client components alike.
 */

export type PublicLanguage = "en" | "bg";

export interface PublicI18n {
    language: PublicLanguage;
    timezone: string;
    dateFormat: string;
    /** Author shown on posts: the author-name setting, else the site title. */
    authorName?: string;
}

export const DEFAULT_DATE_FORMAT = "MMMM d, yyyy";

export const normalizeLanguage = (value?: string | null): PublicLanguage => {
    const base = (value ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return base === "bg" ? "bg" : "en";
};

export const isValidTimeZone = (tz?: string | null): tz is string => {
    if (!tz) return false;
    try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
    } catch {
        return false;
    }
};

export const resolveI18n = (
    settings?: {
        language?: string | null;
        timezone?: string | null;
        dateFormat?: string | null;
        authorName?: string | null;
        siteTitle?: string | null;
    } | null
): PublicI18n => ({
    language: normalizeLanguage(settings?.language),
    timezone: isValidTimeZone(settings?.timezone) ? settings!.timezone! : "UTC",
    dateFormat: settings?.dateFormat?.trim() || DEFAULT_DATE_FORMAT,
    authorName: settings?.authorName?.trim() || settings?.siteTitle?.trim() || undefined,
});

/** Document title of the not-found page: the localised heading, then the site title. */
export const notFoundDocumentTitle = (
    settings?: { language?: string | null; siteTitle?: string | null } | null
): string => {
    const heading = STRINGS[normalizeLanguage(settings?.language)].notFoundTitle;
    const site = settings?.siteTitle?.trim();
    return site ? `${heading} · ${site}` : heading;
};

/** Document title of the built-in contacts page: the localised heading, then the site title. */
export const contactsDocumentTitle = (
    settings?: { language?: string | null; siteTitle?: string | null } | null
): string => {
    const heading = STRINGS[normalizeLanguage(settings?.language)].contactsTitle;
    const site = settings?.siteTitle?.trim();
    return site ? `${heading} · ${site}` : heading;
};

export const DEFAULT_I18N: PublicI18n = resolveI18n(null);

const STRINGS = {
    en: {
        previous: "Previous",
        nextPage: "Next Page",
        yes: "Yes",
        no: "No",
        comments: "Comments",
        loadingComments: "Loading comments…",
        beFirstToComment: "Be the first to comment.",
        leaveComment: "Leave a comment",
        name: "Name",
        email: "Email (optional)",
        yourComment: "Your comment",
        postComment: "Post comment",
        fillAll: "Please fill in your name and comment.",
        commentThanks: "Thanks! Your comment was submitted and is awaiting moderation.",
        commentError: "Something went wrong. Please try again.",
        searchShort: "Type at least 2 characters...",
        searchStart: "Start typing to search...",
        searching: "Searching...",
        searchError: "Search is unavailable right now. Please try again.",
        searchEmpty: "No results found for",
        searchPlaceholder: "Search...",
        searchResultsFor: "Search results for",
        searchNothing: "Nothing found for",
        searchNothingHint: "Try different keywords or browse the latest posts.",
        searchButton: "Search",
        searchPage: "Page",
        searchBy: "By",
        searchPrevious: "Previous page",
        searchNext: "Next page",
        notFoundTitle: "This page can't be found",
        notFoundText: "It looks like nothing was found at this address. Try a search instead.",
        backHome: "Back to the home page",
        heroTitle: "Welcome to Our Blog",
        heroSubtitle: "Discover amazing content and stories",
        newsletterTitle: "Sign up for email updates",
        newsletterSubtitle: "Get the latest posts delivered to your inbox",
        newsletterButton: "Sign Up",
        newsletterPlaceholder: "Enter your email",
        contactsTitle: "Contact",
        contactFormTitle: "Get in touch",
        contactFormSubtitle: "Have a question or a suggestion? Send me a message.",
        contactFormButton: "Send",
        menu: "Menu",
        openMenu: "Open menu",
        closeMenu: "Close menu",
        openSearch: "Open search",
        closeSearch: "Close search",
        invalidEmail: "Please enter a valid email address.",
        newsletterThanks: "Thanks! Your sign-up has been received.",
        newsletterError: "Something went wrong. Please try again.",
        newsletterConsent: "By subscribing you agree that we store your email address to send you updates. You can unsubscribe at any time.",
        subscribing: "Sending...",
        contactName: "Your name",
        contactEmail: "Your email",
        contactSubject: "Subject",
        contactMessage: "Your message",
        contactSend: "Send message",
        viewRecipe: "View recipe",
        contactFillAll: "Please fill in your name, email and message.",
        contactThanks: "Thank you! Your message has been sent.",
        contactError: "Something went wrong. Please try again.",
        contactConsent: "By sending this form you agree that we store your name, email and message in order to reply to you.",
        recipeIngredients: "Ingredients",
        recipeSteps: "Method",
        recipeNotes: "Notes",
        recipePrep: "Prep",
        recipeCook: "Cook",
        recipeTotal: "Total",
        recipeServings: "Servings",
        recipeVideo: "Video",
        recipeWatchVideo: "Watch the video",
        recipeHours: "h",
        recipeMinutes: "min",
        writtenBy: "Written by",
        shareThis: "Share this:",
        shareX: "Share on X",
        shareFacebook: "Share on Facebook",
        copyLink: "Copy link",
        linkCopied: "Link copied",
        shareNative: "Share",
        like: "Like",
        liked: "Liked",
        likeError: "Could not save your like. Please try again.",
        website: "Website (optional)",
        reply: "Reply",
        cancelReply: "Cancel reply",
        replyTo: "Reply to",
        helpful: "Helpful",
        helpfulError: "Could not save your vote. Please try again.",
        subcategories: "Subcategories",
        parentCategory: "Parent category",
    },
    bg: {
        previous: "Назад",
        nextPage: "Следваща страница",
        yes: "Да",
        no: "Не",
        comments: "Коментари",
        loadingComments: "Зареждане на коментари…",
        beFirstToComment: "Бъдете първият, който коментира.",
        leaveComment: "Оставете коментар",
        name: "Име",
        email: "Имейл (по желание)",
        yourComment: "Вашият коментар",
        postComment: "Публикувай коментар",
        fillAll: "Моля, попълнете име и коментар.",
        commentThanks: "Благодарим! Коментарът ви е изпратен и очаква одобрение.",
        commentError: "Възникна грешка. Моля, опитайте отново.",
        searchShort: "Въведете поне 2 символа...",
        searchStart: "Започнете да пишете, за да търсите...",
        searching: "Търсене...",
        searchError: "Търсенето не е достъпно в момента. Моля, опитайте отново.",
        searchEmpty: "Няма намерени резултати за",
        searchPlaceholder: "Търсене...",
        searchResultsFor: "Резултати от търсенето за",
        searchNothing: "Няма намерени резултати за",
        searchNothingHint: "Опитайте с други думи или разгледайте най-новото.",
        searchButton: "Търси",
        searchPage: "Страница",
        searchBy: "От",
        searchPrevious: "Предишна страница",
        searchNext: "Следваща страница",
        notFoundTitle: "Страницата не е намерена",
        notFoundText: "На този адрес няма нищо. Опитайте с търсене.",
        backHome: "Към началната страница",
        heroTitle: "Добре дошли в блога",
        heroSubtitle: "Открийте интересно съдържание и истории",
        newsletterTitle: "Абонирайте се за новини по имейл",
        newsletterSubtitle: "Получавайте новите публикации в пощата си",
        newsletterButton: "Запиши се",
        newsletterPlaceholder: "Твоят имейл",
        contactsTitle: "Контакти",
        contactFormTitle: "Пиши ми",
        contactFormSubtitle: "Имаш въпрос или предложение? Изпрати ми съобщение.",
        contactFormButton: "Изпрати",
        menu: "Меню",
        openMenu: "Отвори менюто",
        closeMenu: "Затвори менюто",
        openSearch: "Отвори търсенето",
        closeSearch: "Затвори търсенето",
        invalidEmail: "Моля, въведете валиден имейл адрес.",
        newsletterThanks: "Благодарим! Записването ви е получено.",
        newsletterError: "Възникна грешка. Моля, опитайте отново.",
        newsletterConsent: "С абонирането се съгласявате да съхраняваме имейл адреса ви, за да ви изпращаме новини. Можете да се отпишете по всяко време.",
        subscribing: "Изпращане...",
        contactName: "Вашето име",
        contactEmail: "Вашият имейл",
        contactSubject: "Тема",
        contactMessage: "Вашето съобщение",
        contactSend: "Изпрати съобщението",
        viewRecipe: "Виж рецептата",
        contactFillAll: "Моля, попълнете име, имейл и съобщение.",
        contactThanks: "Благодарим! Съобщението ви е изпратено.",
        contactError: "Възникна грешка. Моля, опитайте отново.",
        contactConsent: "С изпращането на формата се съгласявате да съхраняваме името, имейла и съобщението ви, за да ви отговорим.",
        recipeIngredients: "Необходими продукти",
        recipeSteps: "Начин на приготвяне",
        recipeNotes: "Бележки",
        recipePrep: "Подготовка",
        recipeCook: "Готвене",
        recipeTotal: "Общо",
        recipeServings: "Порции",
        recipeVideo: "Видео",
        recipeWatchVideo: "Гледай видеото",
        recipeHours: "ч",
        recipeMinutes: "мин",
        writtenBy: "Написано от",
        shareThis: "Сподели:",
        shareX: "Сподели в X",
        shareFacebook: "Сподели във Facebook",
        copyLink: "Копирай линка",
        linkCopied: "Линкът е копиран",
        shareNative: "Сподели",
        like: "Харесвам",
        liked: "Харесано",
        likeError: "Харесването не беше записано. Моля, опитайте отново.",
        website: "Уебсайт (по желание)",
        reply: "Отговори",
        cancelReply: "Откажи отговора",
        replyTo: "Отговор до",
        helpful: "Полезно",
        helpfulError: "Гласът ви не беше записан. Моля, опитайте отново.",
        subcategories: "Подкатегории",
        parentCategory: "Основна категория",
    },
} as const;

export type StringKey = keyof (typeof STRINGS)["en"];

export const t = (i18n: PublicI18n | undefined, key: StringKey): string =>
    (STRINGS[i18n?.language ?? "en"] ?? STRINGS.en)[key] ?? STRINGS.en[key];

const TOKEN = /'([^']*)'|yyyy|yy|MMMM|MMM|MM|M|dd|d/g;

/**
 * Format a date using the tenant's pattern (date-fns style tokens: yyyy, yy,
 * MMMM, MMM, MM, M, dd, d; 'quoted' literals) in the tenant's timezone and
 * language. Returns "" for invalid input.
 */
export const formatDate = (iso: string | Date | null | undefined, i18n: PublicI18n = DEFAULT_I18N): string => {
    if (!iso) return "";
    const d = iso instanceof Date ? iso : new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const locale = i18n.language === "bg" ? "bg-BG" : "en-US";
    const part = (opts: Intl.DateTimeFormatOptions, type: Intl.DateTimeFormatPartTypes) =>
        new Intl.DateTimeFormat(locale, { timeZone: i18n.timezone, ...opts })
            .formatToParts(d)
            .find((p) => p.type === type)?.value ?? "";
    const render = (pattern: string) =>
        pattern.replace(TOKEN, (m, literal?: string) => {
            if (literal !== undefined) return literal || "'";
            switch (m) {
                case "yyyy": return part({ year: "numeric" }, "year");
                case "yy": return part({ year: "2-digit" }, "year");
                case "MMMM": return part({ month: "long", day: "numeric" }, "month");
                case "MMM": return part({ month: "short", day: "numeric" }, "month");
                case "MM": return part({ month: "2-digit" }, "month");
                case "M": return part({ month: "numeric" }, "month");
                case "dd": return part({ day: "2-digit" }, "day");
                default: return part({ day: "numeric" }, "day");
            }
        });
    try {
        return render(i18n.dateFormat);
    } catch {
        return render(DEFAULT_DATE_FORMAT);
    }
};
