export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    status: "ok",
    service: "universal-app-foundation",
    timestamp: new Date().toISOString(),
  });
}
