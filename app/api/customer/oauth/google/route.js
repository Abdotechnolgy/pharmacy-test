import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  const { searchParams, origin } = new URL(request.url);
  const platform = searchParams.get("platform") === "mobile" ? "mobile" : "web";
  const appRedirect = searchParams.get("appRedirect") || "";

  // Check live Supabase OAuth provider state first so users see a clear Arabic error if unconfigured
  try {
    const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: serviceKey },
      cache: "no-store",
    });
    if (settingsRes.ok) {
      const settings = await settingsRes.json();
      if (!settings?.external?.google) {
        if (platform === "mobile" && appRedirect) {
          const sep = appRedirect.includes("?") ? "&" : "?";
          return NextResponse.redirect(
            `${appRedirect}${sep}oauth_error=${encodeURIComponent("يلزم تفعيل Google Provider من لوحة تحكم Supabase Authentication أولاً")}`
          );
        }
        return NextResponse.redirect(
          `${origin}/account?oauth_error=${encodeURIComponent("تسجيل الدخول بجوجل غير مفعّل حاليًا في إعدادات Supabase")}`
        );
      }
    }
  } catch {}

  const callbackUrl =
    platform === "mobile" && appRedirect
      ? `${origin}/auth/mobile-callback?next=${encodeURIComponent(appRedirect)}`
      : `${origin}/account`;

  const authUrl = `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(callbackUrl)}`;
  return NextResponse.redirect(authUrl);
}
