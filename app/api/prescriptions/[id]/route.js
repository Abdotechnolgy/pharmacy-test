import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";
import { notifyCustomer } from "../../../../lib/pushNotifications";

const VALID_STATUSES = ["pending", "reviewed", "preparing", "ready", "completed", "cancelled"];
const STATUS_LABELS = {
  pending: "قيد المراجعة",
  reviewed: "تمت مراجعة الروشتة",
  preparing: "جاري تجهيز الروشتة",
  ready: "الروشتة جاهزة للتوصيل",
  completed: "تم التسليم",
  cancelled: "ملغاة",
};

function parseId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  const update = { updated_at: new Date().toISOString() };

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return Response.json({ error: "حالة الروشتة غير صحيحة" }, { status: 400 });
    }
    update.status = body.status;
  }
  if (body.pharmacistReply !== undefined) {
    update.pharmacist_reply = String(body.pharmacistReply || "").trim().slice(0, 1000);
  }
  if (body.estimatedPrice !== undefined) {
    if (body.estimatedPrice === null || body.estimatedPrice === "") {
      update.estimated_price = null;
    } else {
      const price = Number(body.estimatedPrice);
      if (!Number.isFinite(price) || price < 0) {
        return Response.json({ error: "السعر التقديري غير صحيح" }, { status: 400 });
      }
      update.estimated_price = price;
    }
  }

  const { data, error } = await supabaseAdmin
    .from("prescriptions")
    .update(update)
    .eq("id", numId)
    .select()
    .single();

  if (error) return safeError(error);

  const label = STATUS_LABELS[data.status] || data.status;
  const priceNote = data.estimated_price != null ? ` — السعر: ${data.estimated_price} ج.م` : "";
  await notifyCustomer({
    userId: data.user_id,
    phone: data.customer_phone,
    title: `تحديث الروشتة #${data.id}`,
    body: `الحالة: ${label}${priceNote}${data.pharmacist_reply ? ` — ${data.pharmacist_reply}` : ""}`,
    data: { type: "prescription_status", prescriptionId: data.id, status: data.status },
  });

  let imageUrl = "";
  if (data.image_path) {
    const { data: signed } = await supabaseAdmin.storage
      .from("prescriptions")
      .createSignedUrl(data.image_path, 3600);
    imageUrl = signed?.signedUrl || "";
  }

  return Response.json({ ...rowToCamel(data), imageUrl });
}

export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { data: existing } = await supabaseAdmin
    .from("prescriptions")
    .select("image_path")
    .eq("id", numId)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("prescriptions").delete().eq("id", numId);
  if (error) return safeError(error);

  if (existing?.image_path) {
    await supabaseAdmin.storage.from("prescriptions").remove([existing.image_path]).catch(() => {});
  }
  return Response.json({ success: true });
}
