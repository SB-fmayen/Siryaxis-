import type { NextRequest } from "next/server";

const routes = new Map([
  ["directory", "/api/v1/directory"],
  ["departments", "/api/v1/departments"],
  ["municipalities", "/api/v1/municipalities"],
  ["categories", "/api/v1/categories"],
  ["me", "/api/v1/auth/me"],
  ["permission", "/api/v1/auth/permissions/catalog-edit"],
  ["admin", "/api/v1/admin/categories"],
]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ kind: string }> },
) {
  const { kind } = await context.params;
  const route = routes.get(kind);
  if (request.headers.get("host") !== "127.0.0.1:3000" || !route)
    return new Response(null, { status: 404 });
  try {
    const headers = new Headers();
    if (["me", "permission", "admin"].includes(kind)) {
      const cookie = request.headers
        .get("cookie")
        ?.split(";")
        .map((part) => part.trim())
        .filter((part) => part.startsWith("__Host-siryaxis="))
        .join("; ");
      if (cookie) headers.set("cookie", cookie);
    }
    const result = await fetch(
      "http://127.0.0.1:3001" +
        route +
        (kind === "directory" ? request.nextUrl.search : ""),
      {
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    return new Response(result.body, {
      status: result.status,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
    });
  } catch {
    return new Response(null, {
      status: 503,
      headers: { "cache-control": "no-store" },
    });
  }
}
