import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, rowsToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

const ALLOWED_FIELDS = ["name", "phone", "address", "notes"];

function parseId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function GET(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { data: customer, error } = await supabaseAdmin.from("customers").select("*").eq("id", numId).single();
  if (error) return safeError(error);
  const { data: orders } = await supabaseAdmin
    .from("orders")
    .select("*")
    .eq("customer_id", numId)
    .order("created_at", { ascending: false });
  return Response.json({ ...rowToCamel(customer), orders: rowsToCamel(orders) });
}

export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  const filtered = {};
  for (const key of ALLOWED_FIELDS) {
    if (body[key] !== undefined) filtered[key] = body[key];
  }
  const { data, error } = await supabaseAdmin.from("customers").update(objectToSnake(filtered)).eq("id", numId).select().single();
  if (error) return safeError(error);
  return Response.json(rowToCamel(data));
}
