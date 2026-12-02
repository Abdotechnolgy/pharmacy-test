import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowToCamel, objectToSnake } from "../../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../../lib/requireAdmin";
import { safeError } from "../../../../lib/apiError";

const ALLOWED_FIELDS = ["title", "icon", "isActive", "cta", "sortOrder"];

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
  const dbPayload = objectToSnake(filtered);
  if (body.desc !== undefined) {
    dbPayload.description = body.desc;
  } else if (body.description !== undefined) {
    dbPayload.description = body.description;
  }

  const { data, error } = await supabaseAdmin.from("services").update(dbPayload).eq("id", numId).select().single();
  if (error) return safeError(error);

  const responseData = rowToCamel(data);
  if (responseData.description !== undefined) {
    responseData.desc = responseData.description;
    delete responseData.description;
  }
  return Response.json(responseData);
}

export async function DELETE(request, { params }) {
  if (!(await isAuthorizedAdminRequest(request))) return unauthorizedResponse();
  const { id: rawId } = await params;
  const numId = parseId(rawId);
  if (!numId) return Response.json({ error: "معرف غير صحيح" }, { status: 400 });

  const { error } = await supabaseAdmin.from("services").delete().eq("id", numId);
  if (error) return safeError(error);
  return Response.json({ success: true });
}
