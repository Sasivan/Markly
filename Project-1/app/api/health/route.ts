import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/server/db";
import { getEnvDiagnostics } from "@/server/env";
import { getRequestId, log } from "@/server/log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  const requestId = getRequestId(req);
  const envStatus = getEnvDiagnostics();
  const dbStatus = await checkDatabaseHealth();

  const isHealthy = dbStatus.reachable && envStatus.valid;
  const payload = {
    ok: isHealthy,
    status: isHealthy ? "ok" : "degraded",
    database: dbStatus.reachable ? "ok" : "unreachable",
    driver: dbStatus.driver,
    envValid: envStatus.valid,
    supabaseConfigured: envStatus.supabaseConfigured,
    requestId,
    timestamp: new Date().toISOString(),
  };

  if (!isHealthy) {
    log.error("Health check degraded", payload);
  }

  return NextResponse.json(payload, {
    status: isHealthy ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
      "x-request-id": requestId,
    },
  });
}
