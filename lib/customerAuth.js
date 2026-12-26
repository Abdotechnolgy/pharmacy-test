import "server-only";
import { cookies } from "next/headers";
import { supabaseAdmin } from "./supabaseAdmin";

export const CUSTOMER_COOKIE = "sb-customer-token";
const PHONE_RE = /^01[0125]\d{8}$/;

export function extractBearerOrCookieToken(request) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`${CUSTOMER_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function getCustomerUser(tokenOverride) {
  let token = tokenOverride;
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(CUSTOMER_COOKIE)?.value;
  }
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export async function getCustomerUserFromRequest(request) {
  const token = extractBearerOrCookieToken(request);
  if (!token) return null;
  return getCustomerUser(token);
}

export function setCustomerSessionCookie(response, accessToken, maxAge = 3600 * 24 * 7) {
  response.cookies.set(CUSTOMER_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export function clearCustomerSessionCookie(response) {
  response.cookies.set(CUSTOMER_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function syncCustomerProfile(user, overrides = {}) {
  if (!user?.id) return null;
  const meta = user.user_metadata || {};
  const fallbackName = overrides.name ?? meta.full_name ?? meta.name ?? "";
  const fallbackPhone = overrides.phone ?? meta.phone ?? "";
  const fallbackAddress = overrides.address ?? meta.address ?? "";
  const avatarUrl = meta.avatar_url ?? meta.picture ?? "";
  const email = user.email ?? "";

  try {
    const { data: existing, error: readErr } = await supabaseAdmin
      .from("customer_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (readErr) {
      return {
        userId: user.id,
        name: fallbackName,
        phone: fallbackPhone,
        address: fallbackAddress,
        email,
        avatarUrl,
      };
    }

    const nextPayload = {
      user_id: user.id,
      name: (overrides.name !== undefined ? overrides.name : existing?.name || fallbackName).trim(),
      phone: (overrides.phone !== undefined ? overrides.phone : existing?.phone || fallbackPhone).trim(),
      address: (overrides.address !== undefined ? overrides.address : existing?.address || fallbackAddress).trim(),
      email: email || existing?.email || "",
      avatar_url: avatarUrl || existing?.avatar_url || "",
      updated_at: new Date().toISOString(),
    };

    const { data: saved, error: upsertErr } = await supabaseAdmin
      .from("customer_profiles")
      .upsert(nextPayload, { onConflict: "user_id" })
      .select()
      .single();

    if (upsertErr || !saved) {
      return {
        userId: user.id,
        name: nextPayload.name,
        phone: nextPayload.phone,
        address: nextPayload.address,
        email: nextPayload.email,
        avatarUrl: nextPayload.avatar_url,
      };
    }

    if (PHONE_RE.test(saved.phone)) {
      const { data: cust } = await supabaseAdmin
        .from("customers")
        .select("id")
        .eq("phone", saved.phone)
        .maybeSingle();

      if (!cust) {
        await supabaseAdmin.from("customers").insert({
          name: saved.name || "عميل مسجل",
          phone: saved.phone,
          address: saved.address || "",
        });
      }
    }

    return {
      userId: saved.user_id,
      name: saved.name,
      phone: saved.phone,
      address: saved.address,
      email: saved.email,
      avatarUrl: saved.avatar_url,
    };
  } catch {
    return {
      userId: user.id,
      name: fallbackName,
      phone: fallbackPhone,
      address: fallbackAddress,
      email,
      avatarUrl,
    };
  }
}

export function isMissingSchemaError(error) {
  return error?.code === "42P01" || error?.code === "PGRST205" || /schema cache|does not exist/i.test(error?.message || "");
}
