import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowsToCamel } from "../../../../lib/caseMap";
import { safeError } from "../../../../lib/apiError";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../../lib/rateLimit";

export const dynamic = "force-dynamic";

const PHONE_RE = /^01[0125]\d{8}$/;

// GET /api/orders/track?id=12&phone=010xxxxxxxx
// تتبّع آمن للطلب: يشترط مطابقة رقم الطلب + رقم الموبايل معًا، ولا يرجّع أي
// بيانات شخصية حساسة (الاسم أو العنوان أو الملاحظات).
export async function GET(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`track:${ip}`, { limit: 25, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSeconds);

  const { searchParams } = new URL(request.url);
  const numId = Number(searchParams.get("id"));
  const phone = String(searchParams.get("phone") || "").trim();

  if (!Number.isInteger(numId) || numId <= 0) {
    return Response.json({ error: "أدخل رقم طلب صحيح" }, { status: 400 });
  }
  if (!PHONE_RE.test(phone)) {
    return Response.json({ error: "أدخل رقم موبايل مصري صحيح" }, { status: 400 });
  }

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, status, subtotal, total, payment_method, created_at")
    .eq("id", numId)
    .eq("customer_phone", phone)
    .maybeSingle();

  if (error) return safeError(error);
  if (!order) {
    return Response.json(
      { error: "لم يتم العثور على طلب بهذه البيانات — تأكد من رقم الطلب ورقم الموبايل" },
      { status: 404 }
    );
  }

  const { data: items, error: itemsError } = await supabaseAdmin
    .from("order_items")
    .select("product_name, price, old_price, quantity")
    .eq("order_id", order.id);

  if (itemsError) return safeError(itemsError);

  return Response.json({
    id: order.id,
    status: order.status,
    subtotal: Number(order.subtotal),
    total: Number(order.total),
    paymentMethod: order.payment_method,
    createdAt: order.created_at,
    items: rowsToCamel(items || []),
  });
}
