import { convertUrl } from "@/lib/convert";

export const maxDuration = 30;

export async function POST(request: Request) {
  let url = "";
  try {
    const body = await request.json();
    if (typeof body?.url === "string") url = body.url;
  } catch {}

  const outcome = await convertUrl(url);
  return Response.json(outcome, {
    status: outcome.ok ? 200 : outcome.kind === "invalid" ? 400 : 200,
  });
}
