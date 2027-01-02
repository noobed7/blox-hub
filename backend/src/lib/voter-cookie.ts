import type { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isUuid } from "@/utils/helpers";

const COOKIE = "bh_voter";

/** The anonymous browser id behind likes and helpful votes, if this browser has one. */
export const readVoter = (req: NextRequest): string | undefined => {
    const value = req.cookies.get(COOKIE)?.value;
    return value && isUuid(value) ? value : undefined;
};

export const readOrCreateVoter = (req: NextRequest): { browserId: string; isNew: boolean } => {
    const existing = readVoter(req);
    return existing ? { browserId: existing, isNew: false } : { browserId: randomUUID(), isNew: true };
};

export const rememberVoter = (res: NextResponse, browserId: string) => {
    res.cookies.set(COOKIE, browserId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
    });
};
