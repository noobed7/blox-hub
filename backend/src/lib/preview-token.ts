import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Short-lived, stateless token that lets the public site render one draft
 * entry for its owner. Format: `<base64url(payload)>.<base64url(hmac)>`.
 * The payload binds tenant, entry and expiry; the HMAC key is derived from the
 * auth secret with a purpose label so it can't be replayed as anything else.
 */

export const PREVIEW_TOKEN_TTL_SECONDS = 15 * 60;

const KEY_PURPOSE = "blox-hub:entry-preview:v1";

export type PreviewTokenPayload = {
    /** tenant */
    c: string;
    /** entry id */
    e: string;
    /** expiry, unix seconds */
    x: number;
};

const deriveKey = (secret: string): Buffer =>
    createHmac("sha256", secret).update(KEY_PURPOSE).digest();

const sign = (body: string, secret: string): Buffer =>
    createHmac("sha256", deriveKey(secret)).update(body).digest();

export const signPreviewToken = (opts: {
    secret: string;
    clientGuid: string;
    entryId: string;
    ttlSeconds?: number;
    /** unix seconds; injectable for tests */
    now?: number;
}): { token: string; expiresAt: number } => {
    const now = opts.now ?? Math.floor(Date.now() / 1000);
    const expiresAt = now + (opts.ttlSeconds ?? PREVIEW_TOKEN_TTL_SECONDS);
    const payload: PreviewTokenPayload = { c: opts.clientGuid, e: opts.entryId, x: expiresAt };
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const mac = sign(body, opts.secret).toString("base64url");
    return { token: `${body}.${mac}`, expiresAt };
};

/** Returns the payload when signature and expiry are valid, otherwise null. */
export const verifyPreviewToken = (
    token: string,
    secret: string,
    now: number = Math.floor(Date.now() / 1000)
): PreviewTokenPayload | null => {
    if (typeof token !== "string" || token.length > 2048) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, mac] = parts;

    const expected = sign(body, secret);
    const given = Buffer.from(mac, "base64url");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

    try {
        const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<PreviewTokenPayload>;
        if (
            typeof payload.c !== "string" ||
            typeof payload.e !== "string" ||
            typeof payload.x !== "number" ||
            !Number.isFinite(payload.x)
        ) {
            return null;
        }
        if (payload.x <= now) return null;
        return { c: payload.c, e: payload.e, x: payload.x };
    } catch {
        return null;
    }
};
