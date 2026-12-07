import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { validateCsrfOrigin } from "./csrf";

export class AuthError extends Error {
  status: number;
  response: NextResponse;

  constructor(message: string = "Unauthorized", status: number = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.response = NextResponse.json({ error: "Unauthorized" }, { status });
  }
}

export class CsrfError extends Error {
  status: number;
  response: NextResponse;

  constructor(message: string = "Forbidden", status: number = 403) {
    super(message);
    this.name = "CsrfError";
    this.status = status;
    this.response = NextResponse.json({ error: "Forbidden" }, { status });
  }
}

function getErrorStatus(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = (err as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return null;
}

export async function requireUser(req?: Request): Promise<User> {
  if (req) {
    if (!validateCsrfOrigin(req)) {
      throw new CsrfError("Forbidden", 403);
    }
  } else {
    try {
      const headerList = await headers();
      if (!validateCsrfOrigin(headerList)) {
        throw new CsrfError("Forbidden", 403);
      }
    } catch (e: unknown) {
      if (e instanceof CsrfError) throw e;
      // Ignore request scope error when called outside Next.js request context
    }
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      throw new AuthError("Unauthorized", 401);
    }

    return user;
  } catch (err: unknown) {
    if (err instanceof AuthError || err instanceof CsrfError) {
      throw err;
    }
    throw new AuthError("Unauthorized", 401);
  }
}

export function handleAuthError(err: unknown): NextResponse | null {
  const status = getErrorStatus(err);
  if (err instanceof CsrfError || status === 403) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (err instanceof AuthError || status === 401) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
