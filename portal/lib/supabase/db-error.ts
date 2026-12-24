import { AppError } from "@/lib/utils/errors";

interface DatabaseError {
  code?: string;
  message: string;
}

/** Codes our own SQL functions raise with messages written for staff. */
const STAFF_MESSAGE_CODES = new Set(["22023", "P0002", "22004"]);

export function toAppError(error: DatabaseError): AppError {
  const make = (code: string, message: string, statusCode: number) =>
    new AppError({ code, message, statusCode, expose: true, cause: error });

  if (error.code && STAFF_MESSAGE_CODES.has(error.code)) {
    return make("INVALID_OPERATION", error.message, 409);
  }
  switch (error.code) {
    case "42501":
      return make(
        "FORBIDDEN",
        /permission denied|row-level security/i.test(error.message)
          ? "You do not have permission to do this."
          : error.message,
        403,
      );
    case "PGRST116":
      return make("NOT_FOUND", "This record does not exist or you cannot access it.", 404);
    case "23503":
      return make("IN_USE", "This item is still used elsewhere, or refers to a missing item.", 409);
    case "23505":
      return make("CONFLICT", "An item with the same details already exists.", 409);
    case "23514":
      return make("VALIDATION_ERROR", "Some values are not allowed. Check the form.", 400);
    // Missing function, column or table: the code is newer than the database schema.
    case "PGRST202":
    case "PGRST204":
    case "PGRST205":
    case "42703":
    case "42P01":
    case "42883":
      return make(
        "DATABASE_UPDATE_REQUIRED",
        "The database is missing an update, so nothing was changed. Ask the developer to apply the latest database migration.",
        503,
      );
  }
  // Storage reports a policy refusal without a database code.
  if (/row-level security/i.test(error.message)) {
    return make("FORBIDDEN", "You do not have permission to do this.", 403);
  }
  if (/bucket not found/i.test(error.message)) {
    return make("STORAGE_NOT_READY", "Storage is not set up yet: the bucket does not exist.", 503);
  }
  // The cause stays in the server log; staff get a safe, actionable message.
  return new AppError({
    code: "DATABASE_ERROR",
    message: "The database could not complete this request, so nothing was changed. Try again in a moment.",
    statusCode: 500,
    expose: true,
    cause: error,
  });
}

/** Unwraps a Supabase response, throwing a safe error when it failed. */
export function unwrap<T>(response: { data: T; error: DatabaseError | null }): NonNullable<T> {
  if (response.error) throw toAppError(response.error);
  return response.data as NonNullable<T>;
}
