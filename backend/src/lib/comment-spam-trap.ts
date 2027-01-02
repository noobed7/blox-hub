import { createHmac, timingSafeEqual } from "node:crypto";
import { COMMENT_MIN_FILL_MS, COMMENT_TRAP_FIELD } from "@/constants/commentSpamTrap";

/**
 * Spam trap for public comments, with no outside service: a hidden field only a
 * bot fills, and a signed "form handed out at" timestamp. Token format:
 * `<unix ms>.<base64url(hmac)>`. The HMAC key is derived from the auth secret
 * with a purpose label. Tokens do not expire, so long-open pages keep working.
 */

const KEY_PURPOSE = "blox-hub:comment-form:v1";

const sign = (issuedAt: string, clientGuid: string, secret: string): Buffer => {
    const key = createHmac("sha256", secret).update(KEY_PURPOSE).digest();
    return createHmac("sha256", key).update(`${clientGuid}.${issuedAt}`).digest();
};

export const signCommentFormToken = (
    clientGuid: string,
    secret: string,
    now: number = Date.now()
): string => `${now}.${sign(String(now), clientGuid, secret).toString("base64url")}`;

/** True when the raw request body looks machine-sent. */
export const isSuspectedBot = (
    body: unknown,
    clientGuid: string,
    secret: string,
    now: number = Date.now()
): boolean => {
    const fields = (body ?? {}) as Record<string, unknown>;
    if (fields[COMMENT_TRAP_FIELD]) return true;

    const token = fields.formToken;
    if (typeof token !== "string" || token.length > 128) return true;
    const [issuedAt, mac, ...rest] = token.split(".");
    if (!mac || rest.length) return true;

    const expected = sign(issuedAt, clientGuid, secret);
    const given = Buffer.from(mac, "base64url");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return true;

    return now - Number(issuedAt) < COMMENT_MIN_FILL_MS;
};
