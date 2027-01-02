/**
 * Fixed-window limiter held in memory. It is per server instance, so it only
 * slows down floods; use a shared store if stricter limits are needed.
 */
const windows = new Map<string, { count: number; resetAt: number }>();
const MAX_KEYS = 5000;

export const isRateLimited = (key: string, limit: number, windowMs: number): boolean => {
    const now = Date.now();
    const current = windows.get(key);

    if (!current || current.resetAt <= now) {
        if (windows.size >= MAX_KEYS) windows.clear();
        windows.set(key, { count: 1, resetAt: now + windowMs });
        return false;
    }

    current.count += 1;
    return current.count > limit;
};
