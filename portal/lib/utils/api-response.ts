import { NextResponse } from "next/server";

import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "@/types/api";

import { nowIso } from "./date";
import { AppError, normalizeError } from "./errors";

export interface ApiSuccessOptions<T> {
  statusText?: string;
  data?: T;
  message?: string;
  meta?: PaginationMeta;
  status?: number;
  headers?: HeadersInit;
}

export function apiSuccess<T = unknown>(
  options: ApiSuccessOptions<T> = {},
): NextResponse<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    ...(options.statusText !== undefined ? { status: options.statusText } : {}),
    ...(options.message !== undefined ? { message: options.message } : {}),
    ...(options.data !== undefined ? { data: options.data } : {}),
    ...(options.meta !== undefined ? { meta: options.meta } : {}),
    timestamp: nowIso(),
  };

  return NextResponse.json(payload, {
    status: options.status ?? 200,
    headers: options.headers,
  });
}

export function apiError(error: unknown, headers?: HeadersInit): NextResponse<ApiErrorResponse> {
  const normalized = normalizeError(error, nowIso());

  if (normalized.statusCode >= 500 && !(error instanceof AppError && error.expose)) {
    console.error("[API Error]", error);
  }

  return NextResponse.json(normalized.body, {
    status: normalized.statusCode,
    headers,
  });
}

export function withApiHandler<TContext = unknown>(
  handler: (request: Request, context: TContext) => Promise<Response>,
): (request: Request, context: TContext) => Promise<Response> {
  return async (request: Request, context: TContext) => {
    try {
      return await handler(request, context);
    } catch (error) {
      return apiError(error);
    }
  };
}
