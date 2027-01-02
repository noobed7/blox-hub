export const isUuid = (identifier: string) => {
    const regex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
    return regex.test(identifier)
}

// Official Bulgarian streamlined system (Law on transliteration, 2009).
const BG_MAP: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i',
    й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's',
    т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht',
    ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
    // Russian/Serbian/Ukrainian letters that occasionally appear in titles.
    ё: 'yo', ы: 'y', э: 'e', ѝ: 'i', є: 'ye', і: 'i', ї: 'yi', ґ: 'g', ђ: 'dj', ј: 'j', љ: 'lj', њ: 'nj', ћ: 'c', џ: 'dz',
};

const LATIN_MAP: Record<string, string> = {
    ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i',
};

const transliterate = (lower: string): string =>
    lower
        // Streamlined-system special cases: word-final "ия" -> "ia", "ьо" -> "yo".
        .replace(/ия(?![\u0400-\u04FF])/g, 'ia')
        .replace(/ьо/g, 'yo')
        .replace(/[\u0400-\u04FFßæœøđðþłı]/g, (ch) => BG_MAP[ch] ?? LATIN_MAP[ch] ?? ch)
        // Strip accents from Latin letters (é -> e, ü -> u).
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '');

// Deterministic short hash so titles with no transliterable characters
// (e.g. emoji, CJK) still get a stable, usable slug.
const fallbackSlug = (text: string): string => {
    let h = 5381;
    for (const ch of text) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0;
    return `item-${h.toString(36)}`;
};

export const slugify = (text: string): string => {
    const trimmed = text.trim();
    if (!trimmed) return '';

    const slug = transliterate(trimmed.toLowerCase())
        .toLowerCase() // NFKD of compatibility chars (e.g. "№" -> "No") can reintroduce capitals
        .replace(/[^a-z0-9_\s-]/g, '')
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '');

    return slug || fallbackSlug(trimmed);
}
