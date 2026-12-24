import { ZodError } from "zod";

import type { ApiErrorDetail, ApiErrorResponse } from "@/types/api";

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: ApiErrorDetail[];
  public readonly expose: boolean;

  constructor(options: {
    code: string;
    message: string;
    statusCode: number;
    details?: ApiErrorDetail[];
    expose?: boolean;
    cause?: unknown;
  }) {
    super(options.message, { cause: options.cause });
    this.name = new.target.name;
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
    this.expose = options.expose ?? options.statusCode < 500;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request data", details?: ApiErrorDetail[], cause?: unknown) {
    super({ code: "VALIDATION_ERROR", message, statusCode: 400, details, expose: true, cause });
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required", cause?: unknown) {
    super({ code: "AUTHENTICATION_REQUIRED", message, statusCode: 401, expose: true, cause });
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "Insufficient permissions", cause?: unknown) {
    super({ code: "FORBIDDEN", message, statusCode: 403, expose: true, cause });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", cause?: unknown) {
    super({ code: "NOT_FOUND", message, statusCode: 404, expose: true, cause });
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict", cause?: unknown) {
    super({ code: "CONFLICT", message, statusCode: 409, expose: true, cause });
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "Uploaded payload exceeds size limit", cause?: unknown) {
    super({ code: "PAYLOAD_TOO_LARGE", message, statusCode: 413, expose: true, cause });
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message = "Unsupported media type", cause?: unknown) {
    super({ code: "UNSUPPORTED_MEDIA_TYPE", message, statusCode: 415, expose: true, cause });
  }
}

export class ConfigurationError extends AppError {
  constructor(message = "Server configuration error", details?: ApiErrorDetail[], cause?: unknown) {
    super({
      code: "CONFIGURATION_ERROR",
      message,
      statusCode: 500,
      details,
      expose: false,
      cause,
    });
  }
}

export class InternalError extends AppError {
  constructor(message = "An unexpected error occurred", cause?: unknown) {
    super({ code: "INTERNAL_ERROR", message, statusCode: 500, expose: false, cause });
  }
}

export function zodErrorToDetails(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : undefined,
    message: issue.message,
    code: issue.code,
  }));
}

export function normalizeError(
  error: unknown,
  timestamp: string = new Date().toISOString(),
): { statusCode: number; body: ApiErrorResponse } {
  if (error instanceof ZodError) {
    return {
      statusCode: 400,
      body: {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          details: zodErrorToDetails(error),
        },
        timestamp,
      },
    };
  }

  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        success: false,
        error: {
          code: error.code,
          message: error.expose ? error.message : "Internal server error",
          details: error.expose ? error.details : undefined,
        },
        timestamp,
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error",
      },
      timestamp,
    },
  };
}
