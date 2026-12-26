import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { isAuthorizedAdminRequest } from "../../../lib/requireAdmin";
import { getCustomerUserFromRequest, isMissingSchemaError } from "../../../lib/customerAuth";
import { isValidExpoPushToken } from "../../../lib/pushNotifications";
import { safeError } from "../../../lib/apiError";

const PHONE_RE = /^01[0125]\d{8}$/;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  const token = String(body?.token || "").trim();
  const requestedRole = body?.role === "admin" ? "admin" : "customer";
  const phone = String(body?.phone || "").trim();
  const platform = String(body?.platform || "android").slice(0, 20);

  if (!isValidExpoPushToken(token)) {
    return Response.json({ error: "توكن الإشعارات غير صالح" }, { status: 400 });
  }

  // حماية صارمة: تسجيل توكن admin لا يُسمح به إلا بعد التحقق من جلسة الأدمن
  let role = "customer";
  let userId = null;

  if (requestedRole === "admin") {
    const isAdmin = await isAuthorizedAdminRequest(request);
    if (!isAdmin) {
      return Response.json({ error: "غير مصرح بتسجيل توكن إشعارات أدمن" }, { status: 403 });
    }
    role = "admin";
  } else {
    const customer = await getCustomerUserFromRequest(request);
    userId = customer?.id || null;
  }

  const safePhone = PHONE_RE.test(phone) ? phone : "";

  const { error } = await supabaseAdmin
    .from("push_tokens")
    .upsert(
      {
        token,
        role,
        user_id: userId,
        phone: safePhone,
        platform,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );

  if (error) {
    if (isMissingSchemaError(error)) {
      return Response.json({ skipped: true, reason: "schema-v4 pending" }, { status: 202 });
    }
    return safeError(error);
  }

  return Response.json({ success: true, role });
}

export async function DELETE(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "بيانات غير صحيحة" }, { status: 400 });
  }

  const token = String(body?.token || "").trim();
  if (!isValidExpoPushToken(token)) {
    return Response.json({ error: "توكن الإشعارات غير صالح" }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from("push_tokens").delete().eq("token", token);
  if (error && !isMissingSchemaError(error)) return safeError(error);
  return Response.json({ success: true });
}
