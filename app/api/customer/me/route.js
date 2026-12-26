import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { getCustomerUserFromRequest, syncCustomerProfile } from "../../../../lib/customerAuth";

export const dynamic = "force-dynamic";
const PHONE_RE = /^01[0125]\d{8}$/;

export async function GET(request) {
  const user = await getCustomerUserFromRequest(request);
  if (!user) {
    return Response.json({ error: "غير مسجل الدخول" }, { status: 401 });
  }
  const profile = await syncCustomerProfile(user);
  return Response.json({
    user: { id: user.id, email: user.email },
    profile,
  });
}

export async function PUT(request) {
  const user = await getCustomerUserFromRequest(request);
  if (!user) {
    return Response.json({ error: "غير مسجل الدخول" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  const name = String(body?.name || "").trim().slice(0, 120);
  const phone = String(body?.phone || "").trim();
  const address = String(body?.address || "").trim().slice(0, 400);

  if (name.length < 2) {
    return Response.json({ error: "من فضلك أدخل الاسم بالكامل" }, { status: 400 });
  }
  if (phone && !PHONE_RE.test(phone)) {
    return Response.json({ error: "أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)" }, { status: 400 });
  }

  await supabaseAdmin.auth.admin.updateUserById(user.id, {
    user_metadata: { ...(user.user_metadata || {}), name, phone, address },
  });

  const profile = await syncCustomerProfile(user, { name, phone, address });
  return Response.json({
    user: { id: user.id, email: user.email },
    profile,
  });
}
