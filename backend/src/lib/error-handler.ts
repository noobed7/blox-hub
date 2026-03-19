import { NextResponse } from "next/server";
import {
    BadRequestError,
    UnauthorizedError,
    ForbiddenError,
    NotFoundError,
    InternalServerError,
    ConflictError,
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
