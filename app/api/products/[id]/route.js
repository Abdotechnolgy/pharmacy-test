import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

function flattenProduct(row) {
  const { categories, ...rest } = row;
  const camel = rowToCamel(rest);
  return { ...camel, category: categories?.name || camel.category || "", categorySlug: categories?.slug || null };
}

const ALLOWED_FIELDS = ["name", "categoryId", "category", "price", "description", "image", "icon", "badge", "isActive"];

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

export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  const filtered = pickAllowed(body);

  if (filtered.price != null && !(Number(filtered.price) > 0)) {
    return Response.json({ error: "السعر لازم يكون رقم أكبر من صفر" }, { status: 400 });
  }
  if (filtered.categoryId != null) {
    const { data: cat } = await supabaseAdmin.from("categories").select("name").eq("id", filtered.categoryId).single();
    filtered.category = cat?.name || filtered.category || "";
  }

  const { data, error } = await supabaseAdmin
    .from("products")
    .update(objectToSnake(filtered))
    .eq("id", numId)
    .select("*, categories(name, slug)")
    .single();
  if (error) return safeError(error);
  return Response.json(flattenProduct(data));
}

export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { error } = await supabaseAdmin.from("products").delete().eq("id", numId);
  if (error) return safeError(error);
  return Response.json({ success: true });
}
