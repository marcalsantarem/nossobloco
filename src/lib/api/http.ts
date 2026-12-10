import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DatabaseConfigError } from "@/lib/database/client";
import { SpaceAccessError } from "@/lib/security/space-auth";

const PRIVATE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: PRIVATE_HEADERS });
}

export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    { error: message, ...extra },
    { status, headers: PRIVATE_HEADERS },
  );
}

export function jsonRateLimited(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      error: "Muitas requisições em pouco tempo. Aguarde alguns segundos e tente novamente.",
    },
    {
      status: 429,
      headers: {
        ...PRIVATE_HEADERS,
        "Retry-After": String(retryAfterSeconds),
      },
    },
  );
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > 350_000) {
    throw new PayloadTooLargeError("O conteúdo enviado excede o tamanho máximo permitido.");
  }

  try {
    return await request.json();
  } catch {
    throw new BadRequestError("Corpo da requisição JSON inválido.");
  }
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

export class PayloadTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

/**
 * Centralized API error handler.
 * Logs only non-sensitive metadata on the server and returns clean user messages.
 */
export function handleApiError(err: unknown, context: string): NextResponse {
  if (err instanceof SpaceAccessError) {
    return jsonError(err.message, err.status);
  }

  if (err instanceof BadRequestError) {
    return jsonError(err.message, 400);
  }

  if (err instanceof PayloadTooLargeError) {
    return jsonError(err.message, 413);
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message ?? "Dados inválidos.";
    return jsonError(firstIssue, 400);
  }

  if (err instanceof DatabaseConfigError) {
    console.error(`[API:${context}] Database configuration missing.`);
    return jsonError(
      "Serviço temporariamente indisponível. Verifique a configuração do banco de dados.",
      503,
    );
  }

  const errorCode =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "UNKNOWN";

  console.error(`[API:${context}] Unexpected error (code=${errorCode}).`);
  return jsonError(
    "Ocorreu um erro interno ao processar sua solicitação. Tente novamente.",
    500,
  );
}
