import type { NextRequest } from "next/server";
import { searchSchools } from "@/server/schools";

export function GET(request: NextRequest) {
  return Response.json(
    searchSchools(request.nextUrl.searchParams.get("q") ?? ""),
    { headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
