"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function CallbackBridge() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "";

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const query = typeof window !== "undefined" ? window.location.search : "";
    if (!next) return;

    // Forward Supabase OAuth #access_token=... or ?code=... back into the Expo app scheme
    if (hash) {
      window.location.replace(`${next}${hash}`);
    } else if (query) {
      const qs = new URLSearchParams(query);
      qs.delete("next");
      const rest = qs.toString();
      window.location.replace(rest ? `${next}?${rest}` : next);
    }
  }, [next]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory text-navy p-6 text-center">
      <div>
        <p className="font-display font-bold text-lg mb-2">جاري إكمال تسجيل الدخول...</p>
        <p className="text-sm text-navy/60">سيتم إعادتك إلى تطبيق الصيدلية تلقائيًا.</p>
      </div>
    </div>
  );
}

export default function MobileAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-ivory text-navy text-sm">جاري التحويل...</div>}>
      <CallbackBridge />
    </Suspense>
  );
}
