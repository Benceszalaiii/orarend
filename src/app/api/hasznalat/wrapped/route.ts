import { recordWrappedOpen, usageStoreReady } from "@/lib/usage-store";

export async function POST(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    return new Response(null, { status: 415 });
  }
  const payload = await request.json().catch(() => null);
  const { event, first } = payload ?? {};
  if ((event !== "visit" && event !== "story") || typeof first !== "boolean") {
    return new Response(null, { status: 400 });
  }
  // A helyi fejlesztői szerver is használhatja az éles Redis beállításait.
  if (process.env.NODE_ENV === "development")
    return new Response(null, { status: 204 });
  if (!usageStoreReady()) return new Response(null, { status: 503 });
  try {
    await recordWrappedOpen(event, first);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
