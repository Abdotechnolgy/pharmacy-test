import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const VALID_TOKEN_RE = /^(Exponent|Expo)PushToken\[.+\]$/;

export function isValidExpoPushToken(token) {
  return typeof token === "string" && VALID_TOKEN_RE.test(token.trim());
}

async function sendExpoPushMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return;

  const chunks = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    try {
      await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(chunk),
      });
    } catch {
      // Never block core business API on push delivery failure
    }
  }
}

export async function notifyAdmins({ title, body, data = {} }) {
  try {
    const { data: rows, error } = await supabaseAdmin
      .from("push_tokens")
      .select("token")
      .eq("role", "admin");

    if (error || !rows?.length) return;

    const uniqueTokens = [...new Set(rows.map((r) => r.token).filter(isValidExpoPushToken))];
    const messages = uniqueTokens.map((to) => ({
      to,
      sound: "default",
      title,
      body,
      data,
      priority: "high",
    }));

    await sendExpoPushMessages(messages);
  } catch {
    // Ignore missing push_tokens table or transient failures
  }
}

export async function notifyCustomer({ userId, phone, title, body, data = {} }) {
  try {
    const tokenSet = new Set();

    if (userId) {
      const { data: byUser } = await supabaseAdmin
        .from("push_tokens")
        .select("token")
        .eq("role", "customer")
        .eq("user_id", userId);
      for (const row of byUser || []) {
        if (isValidExpoPushToken(row.token)) tokenSet.add(row.token);
      }
    }

    if (phone) {
      const { data: byPhone } = await supabaseAdmin
        .from("push_tokens")
        .select("token")
        .eq("role", "customer")
        .eq("phone", phone);
      for (const row of byPhone || []) {
        if (isValidExpoPushToken(row.token)) tokenSet.add(row.token);
      }
    }

    if (tokenSet.size === 0) return;

    const messages = [...tokenSet].map((to) => ({
      to,
      sound: "default",
      title,
      body,
      data,
      priority: "high",
    }));

    await sendExpoPushMessages(messages);
  } catch {
    // Ignore missing push_tokens table or transient failures
  }
}
