import { NextResponse } from "next/server";
import { supabaseAdmin, createAuthClient } from "../../../../lib/supabaseAdmin";
import { setCustomerSessionCookie, syncCustomerProfile } from "../../../../lib/customerAuth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../../lib/rateLimit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^01[0125]\d{8}$/;

export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`cust-reg:${ip}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSeconds);

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  const name = String(body?.name || "").trim().slice(0, 120);
  const phone = String(body?.phone || "").trim();
  const address = String(body?.address || "").trim().slice(0, 400);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  if (name.length < 2) {
    return NextResponse.json({ error: "من فضلك أدخل الاسم بالكامل" }, { status: 400 });
  }
  if (!PHONE_RE.test(phone)) {
    return NextResponse.json({ error: "أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)" }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "البريد الإلكتروني غير صحيح" }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "كلمة المرور لازم تكون ٦ أحرف على الأقل" }, { status: 400 });
  }

  const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, phone, address },
  });

  if (createErr || !created?.user) {
    const msg = /already|registered|exists/i.test(createErr?.message || "")
      ? "البريد الإلكتروني ده مسجّل بالفعل — جرّب تسجيل الدخول"
      : "تعذّر إنشاء الحساب، حاول مرة أخرى";
    return NextResponse.json({ error: msg }, { status: 409 });
  }

  const authClient = createAuthClient();
  const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInErr || !signInData?.session) {
    return NextResponse.json({ error: "تم إنشاء الحساب، من فضلك سجّل الدخول" }, { status: 201 });
  }

  const profile = await syncCustomerProfile(signInData.user, { name, phone, address });
  const res = NextResponse.json({
    success: true,
    token: signInData.session.access_token,
    user: { id: signInData.user.id, email: signInData.user.email },
    profile,
  }, { status: 201 });

  setCustomerSessionCookie(res, signInData.session.access_token, signInData.session.expires_in || 604800);
  return res;
}
