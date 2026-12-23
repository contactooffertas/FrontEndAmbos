// Check the public Argentine listing without sending cookies or user data.
export const dynamic = "force-dynamic";

function publicListing(html: string) {
  const title = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ?? "";
  return /Rosario Market/i.test(title) && !/unreviewed|sin revisar|acceso anticipado/i.test(title)
    && html.includes("com.rosariomarket.app")
    && /"@type"\s*:\s*"SoftwareApplication"/i.test(html);
}

export async function GET() {
  const channel = process.env.NEXT_PUBLIC_ANDROID_RELEASE_CHANNEL;
  let available = channel === "production";
  if (!channel || channel === "auto") {
    try {
      const res = await fetch("https://play.google.com/store/apps/details?id=com.rosariomarket.app&hl=es&gl=AR", {
        redirect: "error", signal: AbortSignal.timeout(4000), cache: "no-store"
      });
      available = res.ok && publicListing(await res.text());
    } catch { available = false; }
  }
  return Response.json({ available }, { headers: {
    "Cache-Control": "public, max-age=60, s-maxage=900"
  } });
}
