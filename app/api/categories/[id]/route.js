import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

const ALLOWED_FIELDS = ["name", "slug", "description", "image", "icon", "isActive", "showOnHomepage", "featured", "sortOrder"];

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

// PUT /api/categories/:id — تعديل تصنيف واحد (أدمن بس)
export async function PUT(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const body = await request.json();
  const filtered = pickAllowed(body);

  if (filtered.slug != null && !/^[\u0600-\u06FFa-z0-9-]+$/.test(filtered.slug)) {
    return Response.json({ error: "الرابط (slug) لازم يكون حروف عربية أو إنجليزية صغيرة وأرقام وشرطات بس" }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .update(objectToSnake(filtered))
    .eq("id", numId)
    .select()
    .single();
  if (error) {
    if (error.code === "23505") return Response.json({ error: "الرابط (slug) ده مستخدم بالفعل في تصنيف تاني" }, { status: 409 });
    return safeError(error);
  }
  return Response.json(rowToCamel(data));
}

// DELETE /api/categories/:id (أدمن بس) — بيتمنع لو فيه منتجات مرتبطة بالاسم ده
export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { data: category } = await supabaseAdmin.from("categories").select("name").eq("id", numId).single();
  if (category) {
    const { count } = await supabaseAdmin
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("category", category.name);
    if (count && count > 0) {
      return Response.json({ error: `مينفعش تحذف القسم — فيه ${count} منتج مرتبط بيه` }, { status: 409 });
    }
  }

  const { error } = await supabaseAdmin.from("categories").delete().eq("id", numId);
  if (error) return safeError(error);
  return Response.json({ success: true });
}
