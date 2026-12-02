import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

const ALLOWED_FIELDS = ["title", "slug", "excerpt", "content", "image", "isPublished", "publishedAt"];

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
  const filtered = {};
  for (const key of ALLOWED_FIELDS) {
    if (body[key] !== undefined) filtered[key] = body[key];
  }

  if (filtered.isPublished && !filtered.publishedAt) {
    filtered.publishedAt = new Date().toISOString();
  }

  const { data, error } = await supabaseAdmin.from("blog_posts").update(objectToSnake(filtered)).eq("id", numId).select().single();
  if (error) {
    if (error.code === "23505") return Response.json({ error: "الرابط (slug) ده مستخدم بالفعل في مقال تاني" }, { status: 409 });
    return safeError(error);
  }
  return Response.json(rowToCamel(data));
}

export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { error } = await supabaseAdmin.from("blog_posts").delete().eq("id", numId);
  if (error) return safeError(error);
  return Response.json({ success: true });
}
