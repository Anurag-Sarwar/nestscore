export class AppError extends Error {
  public readonly status: number;
  public readonly title: string;
  public readonly type: string;

  constructor(status: number, title: string, detail: string, type: string) {
    super(detail);
    this.name = new.target.name;
    this.status = status;
    this.title = title;
    this.type = type;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(detail = "Bad request") {
    super(
      400,
      "Bad Request",
      detail,
      "https://nestscore.app/errors/bad-request"
    );
  }
}

export class UnauthorizedError extends AppError {
  constructor(detail = "Authentication required") {
    super(
      401,
      "Unauthorized",
      detail,
      "https://nestscore.app/errors/unauthorized"
    );
  }
}

export class ForbiddenError extends AppError {
  constructor(detail = "You do not have permission to perform this action") {
    super(403, "Forbidden", detail, "https://nestscore.app/errors/forbidden");
  }
}

export class NotFoundError extends AppError {
  constructor(detail = "Resource not found") {
    super(404, "Not Found", detail, "https://nestscore.app/errors/not-found");
  }
}

export class ConflictError extends AppError {
  constructor(detail = "Resource already exists") {
    super(409, "Conflict", detail, "https://nestscore.app/errors/conflict");
  }
}
export class TooManyRequestsError extends AppError {
  constructor(detail = "Too many requests, please try again later") {
    super(
      429,
      "Too Many Requests",
      detail,
      "https://nestscore.app/errors/too-many-requests"
    );
  }
}