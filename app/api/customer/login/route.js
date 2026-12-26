import { NextResponse } from "next/server";
import { createAuthClient } from "../../../../lib/supabaseAdmin";
import { setCustomerSessionCookie, syncCustomerProfile } from "../../../../lib/customerAuth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../../lib/rateLimit";

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`cust-login:${ip}`, { limit: 15, windowMs: 15 * 60 * 1000 });
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSeconds);

  let email, password;
  try {
    ({ email, password } = await request.json());
  } catch {
    return NextResponse.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  if (!email || !password || typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "البريد الإلكتروني وكلمة المرور مطلوبان" }, { status: 400 });
  }

  const authClient = createAuthClient();
  const { data, error } = await authClient.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data?.session || !data?.user) {
    return NextResponse.json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" }, { status: 401 });
  }

  const profile = await syncCustomerProfile(data.user);
  const res = NextResponse.json({
    success: true,
    token: data.session.access_token,
    user: { id: data.user.id, email: data.user.email },
    profile,
  });
  setCustomerSessionCookie(res, data.session.access_token, data.session.expires_in || 604800);
  return res;
}
