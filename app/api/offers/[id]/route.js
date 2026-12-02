import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

const ALLOWED_FIELDS = ["productId", "oldPrice", "newPrice", "description", "image", "status", "startDate", "endDate"];

function pickAllowed(obj) {
  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (obj[key] !== undefined) out[key] = obj[key];
  }
  return out;
}

function parseId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function validateOfferUpdate(offer) {
  if (offer.newPrice !== undefined && !(Number(offer.newPrice) > 0)) {
    return "السعر الجديد لازم يكون رقم أكبر من صفر";
  }
  if (offer.oldPrice != null && offer.newPrice != null && Number(offer.newPrice) >= Number(offer.oldPrice)) {
    return "السعر الجديد لازم يكون أقل من السعر القديم";
  }
  if (offer.startDate && offer.endDate && offer.endDate < offer.startDate) {
    return "تاريخ النهاية لازم يكون بعد تاريخ البداية";
  }
  return null;
}

export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  const filtered = pickAllowed(body);
  const validationError = validateOfferUpdate(filtered);
  if (validationError) return Response.json({ error: validationError }, { status: 400 });

  const { data, error } = await supabaseAdmin.from("offers").update(objectToSnake(filtered)).eq("id", numId).select().single();
  if (error) return safeError(error);
  return Response.json(rowToCamel(data));
}

export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { error } = await supabaseAdmin.from("offers").delete().eq("id", numId);
  if (error) return safeError(error);
  return Response.json({ success: true });
}
