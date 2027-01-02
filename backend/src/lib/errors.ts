export class BadRequestError extends Error {
    constructor(message: string = "Bad Request") {
        super(message);
        this.name = "BadRequestError";
    }
}

export class UnauthorizedError extends Error {
    constructor(message: string = "Unauthorized") {
        super(message);
        this.name = "UnauthorizedError";
    }
}

export class ForbiddenError extends Error {
    constructor(message: string = "Forbidden") {
        super(message);
        this.name = "ForbiddenError";
    }
}

export class NotFoundError extends Error {
    constructor(message: string = "Not Found") {
        super(message);
        this.name = "NotFoundError";
    }
}

export class ConflictError extends Error {
    constructor(message: string = "Conflict") {
        super(message);
        this.name = "ConflictError";
    }
}

export class TooManyRequestsError extends Error {
    constructor(message: string = "Too Many Requests") {
        super(message);
        this.name = "TooManyRequestsError";
    }
}

export class InternalServerError extends Error {
    constructor(message: string = "Internal Server Error") {
        super(message);
        this.name = "InternalServerError";
    }
}
