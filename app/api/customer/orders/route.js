import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { rowsToCamel } from "../../../../lib/caseMap";
import { getCustomerUserFromRequest, syncCustomerProfile } from "../../../../lib/customerAuth";
import { safeError } from "../../../../lib/apiError";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const user = await getCustomerUserFromRequest(request);
  if (!user) {
    return Response.json({ error: "غير مسجل الدخول" }, { status: 401 });
  }

  const profile = await syncCustomerProfile(user);
  const phone = profile?.phone?.trim();

  // Query by user_id (if migration v4 ran) or fall back to matching customer_phone
  let ordersData = [];
  const { data: byUser, error: userErr } = await supabaseAdmin
    .from("orders")
    .select("*, order_items(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (!userErr) {
    ordersData = byUser || [];
    if (phone) {
      const { data: byPhone } = await supabaseAdmin
        .from("orders")
        .select("*, order_items(*)")
        .eq("customer_phone", phone)
        .is("user_id", null)
        .order("created_at", { ascending: false });
      if (byPhone?.length) {
        const seen = new Set(ordersData.map((o) => o.id));
        for (const row of byPhone) {
          if (!seen.has(row.id)) ordersData.push(row);
        }
      }
    }
  } else if (phone) {
    const { data: byPhone, error: phoneErr } = await supabaseAdmin
      .from("orders")
      .select("*, order_items(*)")
      .eq("customer_phone", phone)
      .order("created_at", { ascending: false });
    if (phoneErr) return safeError(phoneErr);
    ordersData = byPhone || [];
  }

  const formatted = ordersData.map(({ order_items, ...rest }) => ({
    ...rowsToCamel([rest])[0],
    items: rowsToCamel(order_items || []),
  }));

  return Response.json(formatted);
}
