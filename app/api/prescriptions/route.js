import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { rowToCamel, rowsToCamel } from "../../../lib/caseMap";
import { isAuthorizedAdminRequest, unauthorizedResponse } from "../../../lib/requireAdmin";
import { getCustomerUserFromRequest, isMissingSchemaError, syncCustomerProfile } from "../../../lib/customerAuth";
import { safeError } from "../../../lib/apiError";
import { checkRateLimit, getClientIp, rateLimitResponse } from "../../../lib/rateLimit";
import { notifyAdmins } from "../../../lib/pushNotifications";

export const dynamic = "force-dynamic";

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const ALLOWED_TYPES = Object.keys(MIME_TO_EXT);
const MAX_SIZE = 5 * 1024 * 1024;
const PHONE_RE = /^01[0125]\d{8}$/;

async function attachSignedUrls(rows) {
  if (!rows?.length) return [];
  const enriched = await Promise.all(
    rows.map(async (row) => {
      let imageUrl = "";
      if (row.image_path) {
        const { data } = await supabaseAdmin.storage
          .from("prescriptions")
          .createSignedUrl(row.image_path, 3600);
        imageUrl = data?.signedUrl || "";
      }
      return { ...rowToCamel(row), imageUrl };
    })
  );
  return enriched;
}

// GET /api/prescriptions
// للأدمن: يرجّع كل الروشتات. للعميل المسجل: يرجّع روشتاته هو فقط.
export async function GET(request) {
  const isAdmin = await isAuthorizedAdminRequest(request);
  if (isAdmin) {
    const { data, error } = await supabaseAdmin
      .from("prescriptions")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: "يلزم تشغيل تحديث قاعدة البيانات schema-v4.sql أولاً في Supabase" }, { status: 503 });
      }
      return safeError(error);
    }
    return Response.json(await attachSignedUrls(data));
  }

  const customer = await getCustomerUserFromRequest(request);
  if (!customer) return unauthorizedResponse();

  const profile = await syncCustomerProfile(customer);
  const phone = profile?.phone?.trim();

  const { data: byUser, error } = await supabaseAdmin
    .from("prescriptions")
    .select("*")
    .eq("user_id", customer.id)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) return Response.json([]);
    return safeError(error);
  }

  let rows = byUser || [];
  if (phone) {
    const { data: byPhone } = await supabaseAdmin
      .from("prescriptions")
      .select("*")
      .eq("customer_phone", phone)
      .is("user_id", null)
      .order("created_at", { ascending: false });
    if (byPhone?.length) {
      const seen = new Set(rows.map((r) => r.id));
      for (const r of byPhone) {
        if (!seen.has(r.id)) rows.push(r);
      }
    }
  }

  return Response.json(await attachSignedUrls(rows));
}

// POST /api/prescriptions — استقبال صورة روشتة من الكاميرا أو الجهاز
export async function POST(request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`rx:${ip}`, { limit: 10, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSeconds);

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "بيانات الرفع غير صالحة" }, { status: 400 });
  }

  const file = formData.get("file");
  const customerName = String(formData.get("customerName") || "").trim().slice(0, 120);
  const customerPhone = String(formData.get("customerPhone") || "").trim();
  const customerAddress = String(formData.get("customerAddress") || "").trim().slice(0, 400);
  const notes = String(formData.get("notes") || "").trim().slice(0, 800);

  if (customerName.length < 2) {
    return Response.json({ error: "من فضلك أدخل اسمك بالكامل" }, { status: 400 });
  }
  if (!PHONE_RE.test(customerPhone)) {
    return Response.json({ error: "أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)" }, { status: 400 });
  }
  if (!file || typeof file === "string") {
    return Response.json({ error: "من فضلك صوّر أو اختر صورة الروشتة" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return Response.json({ error: "نوع الصورة لازم يكون JPG أو PNG أو WebP" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "حجم الصورة كبير — الحد الأقصى 5 ميجابايت" }, { status: 400 });
  }

  // تأكد إن bucket الروشتات موجود
  await supabaseAdmin.storage
    .createBucket("prescriptions", {
      public: false,
      fileSizeLimit: MAX_SIZE,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    })
    .catch(() => {});

  const customer = await getCustomerUserFromRequest(request);
  const ext = MIME_TO_EXT[file.type] || "jpg";
  const folder = customer ? customer.id : "guest";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabaseAdmin.storage
    .from("prescriptions")
    .upload(path, buffer, { contentType: file.type });

  if (uploadError) return safeError(uploadError);

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("prescriptions")
    .insert({
      user_id: customer?.id || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_address: customerAddress,
      notes,
      image_path: path,
      status: "pending",
    })
    .select()
    .single();

  if (insertError) {
    await supabaseAdmin.storage.from("prescriptions").remove([path]).catch(() => {});
    if (isMissingSchemaError(insertError)) {
      return Response.json(
        { error: "يلزم تشغيل تحديث قاعدة البيانات schema-v4.sql أولاً في Supabase" },
        { status: 503 }
      );
    }
    return safeError(insertError);
  }

  // إشعار فوري للأدمن على الموبايل
  await notifyAdmins({
    title: `روشتة جديدة #${inserted.id}`,
    body: `${customerName} (${customerPhone}) أرسل روشتة طبية للمراجعة`,
    data: { type: "prescription", prescriptionId: inserted.id },
  });

  const [enriched] = await attachSignedUrls([inserted]);
  return Response.json(enriched, { status: 201 });
}
