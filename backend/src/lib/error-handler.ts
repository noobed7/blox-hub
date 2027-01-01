import { NextResponse } from "next/server";
import {
    BadRequestError,
    UnauthorizedError,
    ForbiddenError,
    NotFoundError,
    InternalServerError,
    ConflictError,
    TooManyRequestsError,
} from "./errors";
import { getRequestLogger } from "./logger";

export const handleError = (
    err: unknown,
    requestLogger: ReturnType<typeof getRequestLogger>
) => {
    if (err instanceof BadRequestError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
    }

    if (err instanceof UnauthorizedError) {
        return NextResponse.json({ error: err.message }, { status: 401 });
    }

    if (err instanceof ForbiddenError) {
        return NextResponse.json({ error: err.message }, { status: 403 });
    }

    if (err instanceof NotFoundError) {
        return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ConflictError) {
        return NextResponse.json({ error: err.message }, { status: 409 });
    }

    if (err instanceof TooManyRequestsError) {
        return NextResponse.json({ error: err.message }, { status: 429 });
    }

    // Postgres errors (Drizzle wraps the driver error in `cause`).
    const dbError = err as { code?: string; cause?: { code?: string } } | null;
    const dbCode = dbError?.cause?.code ?? dbError?.code;
    if (dbCode === "22P02") {
        return NextResponse.json({ error: "Invalid identifier or value" }, { status: 400 });
    }
    if (dbCode === "23503") {
        return NextResponse.json({ error: "Record is referenced by, or references, another record" }, { status: 409 });
    }
    if (dbCode === "23505") {
        return NextResponse.json({ error: "Record already exists" }, { status: 409 });
    }

    if (err instanceof InternalServerError) {
        requestLogger.error({ err }, err.message);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }

    requestLogger.error({ err }, "API server error");
    return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
    );
};
