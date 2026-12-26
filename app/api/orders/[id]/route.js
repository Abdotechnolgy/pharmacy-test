import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, rowsToCamel } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";
import { notifyCustomer } from "../../../../lib/pushNotifications";

const VALID_STATUSES = ["pending", "confirmed", "processing", "completed", "cancelled"];
const STATUS_LABELS = {
  pending: "قيد الانتظار",
  confirmed: "تم تأكيد طلبك",
  processing: "جاري تجهيز طلبك",
  completed: "تم تسليم طلبك",
  cancelled: "تم إلغاء الطلب",
};

function parseId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function GET(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { data: order, error } = await supabaseAdmin.from("orders").select("*").eq("id", numId).single();
  if (error) return safeError(error);
  const { data: items } = await supabaseAdmin.from("order_items").select("*").eq("order_id", numId);
  return Response.json({ ...rowToCamel(order), items: rowsToCamel(items) });
}

export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  if (!VALID_STATUSES.includes(body.status)) {
    return Response.json({ error: "حالة الطلب غير صحيحة" }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.from("orders").update({ status: body.status }).eq("id", numId).select().single();
  if (error) return safeError(error);

  await notifyCustomer({
    userId: data.user_id,
    phone: data.customer_phone,
    title: `تحديث حالة طلبك #${data.id}`,
    body: STATUS_LABELS[data.status] || data.status,
    data: { type: "order_status", orderId: data.id, status: data.status },
  });

  return Response.json(rowToCamel(data));
}
