import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { setCustomerSessionCookie, syncCustomerProfile } from "../../../../../lib/customerAuth";

export async function POST(request) {
  let accessToken;
  try {
    ({ accessToken } = await request.json());
  } catch {
    return NextResponse.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  if (!accessToken || typeof accessToken !== "string") {
    return NextResponse.json({ error: "التوكن مطلوب" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin.auth.getUser(accessToken);
  if (error || !data?.user) {
    return NextResponse.json({ error: "جلسة جوجل غير صالحة أو منتهية" }, { status: 401 });
  }

  const profile = await syncCustomerProfile(data.user);
  const res = NextResponse.json({
    success: true,
    token: accessToken,
    user: { id: data.user.id, email: data.user.email },
    profile,
  });
  setCustomerSessionCookie(res, accessToken);
  return res;
}
