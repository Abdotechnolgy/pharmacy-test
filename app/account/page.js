"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileImage, LogOut, Package, Save, UserCheck } from "lucide-react";
import Seal from "../../components/Seal";

function AccountContent() {
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("oauth_error") || "";

  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [session, setSession] = useState(null); // { user, profile }
  const [orders, setOrders] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const [authForm, setAuthForm] = useState({ name: "", phone: "", address: "", email: "", password: "" });
  const [profileForm, setProfileForm] = useState({ name: "", phone: "", address: "" });
  const [error, setError] = useState(oauthError);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAccountData = useCallback(async () => {
    try {
      const meRes = await fetch("/api/customer/me", { cache: "no-store" });
      if (!meRes.ok) {
        setSession(null);
        return;
      }
      const me = await meRes.json();
      setSession(me);
      setProfileForm({
        name: me.profile?.name || "",
        phone: me.profile?.phone || "",
        address: me.profile?.address || "",
      });
      const [ordRes, rxRes] = await Promise.all([
        fetch("/api/customer/orders", { cache: "no-store" }),
        fetch("/api/prescriptions", { cache: "no-store" }),
      ]);
      if (ordRes.ok) setOrders(await ordRes.json());
      if (rxRes.ok) setPrescriptions(await rxRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash.includes("access_token=")) {
      const params = new URLSearchParams(hash.replace(/^#/, ""));
      const accessToken = params.get("access_token");
      if (accessToken) {
        window.history.replaceState(null, "", window.location.pathname);
        fetch("/api/customer/oauth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken }),
        })
          .then(() => loadAccountData())
          .catch(() => setLoading(false));
        return;
      }
    }
    loadAccountData();
  }, [loadAccountData]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const endpoint = mode === "register" ? "/api/customer/register" : "/api/customer/login";
      const payload =
        mode === "register"
          ? authForm
          : { email: authForm.email, password: authForm.password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "تعذّر إتمام العملية");
      } else {
        await loadAccountData();
      }
    } catch {
      setError("تعذّر الاتصال بالسيرفر");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/customer/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "تعذّر تحديث البيانات");
      else {
        setSession(data);
        setMessage("تم تحديث بياناتك بنجاح");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/customer/logout", { method: "POST" });
    setSession(null);
    setOrders([]);
    setPrescriptions([]);
  };

  if (loading) {
    return <div className="pt-32 pb-24 text-center text-navy/50 text-sm">جاري التحميل...</div>;
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-md">
        <div className="flex flex-col items-center text-center mb-8">
          <Seal className="w-12 h-12 mb-3" />
          <h1 className="font-display font-bold text-2xl text-navy">حساب العميل</h1>
          <p className="text-navy/60 text-sm mt-2">
            سجّل دخولك أو أنشئ حسابًا جديدًا لمتابعة طلباتك وروشتاتك وحفظ عنوانك.
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-navy/10 shadow-[0_15px_40px_rgba(14,42,74,0.08)] p-6 sm:p-8 grid gap-5">
          <a
            href="/api/customer/oauth/google?platform=web"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-navy/15 bg-white py-3 text-sm font-semibold text-navy hover:bg-mist transition-colors"
          >
            المتابعة باستخدام حساب جوجل (Google)
          </a>

          <div className="flex items-center gap-3 text-xs text-navy/40">
            <span className="h-px flex-1 bg-navy/10" />
            أو بالبريد الإلكتروني
            <span className="h-px flex-1 bg-navy/10" />
          </div>

          <div className="grid grid-cols-2 rounded-full bg-mist p-1">
            <button
              type="button"
              onClick={() => { setMode("login"); setError(""); }}
              className={`rounded-full py-2 text-xs font-bold transition-colors ${mode === "login" ? "bg-emerald text-ivory" : "text-navy/60"}`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => { setMode("register"); setError(""); }}
              className={`rounded-full py-2 text-xs font-bold transition-colors ${mode === "register" ? "bg-emerald text-ivory" : "text-navy/60"}`}
            >
              إنشاء حساب جديد
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="grid gap-3">
            {mode === "register" && (
              <>
                <input
                  type="text"
                  value={authForm.name}
                  onChange={(e) => setAuthForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="الاسم بالكامل"
                  className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
                />
                <input
                  type="tel"
                  value={authForm.phone}
                  onChange={(e) => setAuthForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="رقم الموبايل (01xxxxxxxxx)"
                  dir="ltr"
                  className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
                />
                <input
                  type="text"
                  value={authForm.address}
                  onChange={(e) => setAuthForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="عنوان التوصيل"
                  className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
                />
              </>
            )}

            <input
              type="email"
              value={authForm.email}
              onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="البريد الإلكتروني"
              dir="ltr"
              className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
            />
            <input
              type="password"
              value={authForm.password}
              onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="كلمة المرور (٦ أحرف فأكثر)"
              dir="ltr"
              className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
            />

            {error && <p className="text-xs text-red-500 bg-red-50 rounded-xl px-4 py-2.5">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-emerald text-ivory py-3.5 text-sm font-semibold hover:bg-navy transition-colors disabled:opacity-60 mt-1"
            >
              {submitting ? "جاري التنفيذ..." : mode === "register" ? "إنشاء الحساب" : "دخول"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-emerald/10 flex items-center justify-center">
            <UserCheck className="w-5 h-5 text-emerald" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-navy">مرحبًا، {session.profile?.name || session.user?.email}</h1>
            <p className="text-xs text-navy/50">{session.user?.email}</p>
          </div>
        </div>
        <button onClick={handleLogout} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-600 px-4 py-2 text-xs font-bold">
          <LogOut className="w-3.5 h-3.5" /> تسجيل الخروج
        </button>
      </div>

      <form onSubmit={handleSaveProfile} className="rounded-2xl bg-white border border-navy/10 p-6 grid sm:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold text-navy/60 mb-1">الاسم</label>
          <input type="text" value={profileForm.name} onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-navy/10 px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-navy/60 mb-1">الموبايل</label>
          <input type="tel" value={profileForm.phone} onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))} dir="ltr" className="w-full rounded-xl border border-navy/10 px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-navy/60 mb-1">العنوان</label>
          <input type="text" value={profileForm.address} onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))} className="w-full rounded-xl border border-navy/10 px-3 py-2.5 text-sm" />
        </div>
        <div className="sm:col-span-3 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-full bg-emerald text-ivory px-5 py-2.5 text-xs font-bold">
            <Save className="w-3.5 h-3.5" /> حفظ بياناتي
          </button>
          {message && <span className="text-xs text-emerald font-semibold">{message}</span>}
          {error && <span className="text-xs text-red-500 font-semibold">{error}</span>}
        </div>
      </form>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-navy/10 p-6">
          <h2 className="font-display font-bold text-navy flex items-center gap-2 mb-4">
            <Package className="w-4 h-4 text-emerald" /> طلباتي ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="text-sm text-navy/50">لا توجد طلبات مسجلة بحسابك بعد.</p>
          ) : (
            <div className="grid gap-3">
              {orders.map((o) => (
                <Link key={o.id} href={`/track?id=${o.id}&phone=${encodeURIComponent(o.customerPhone)}`} className="rounded-xl border border-navy/10 p-3.5 hover:border-emerald transition-colors flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-sm text-navy">طلب #{o.id}</p>
                    <p className="text-xs text-navy/50">{o.status}</p>
                  </div>
                  <span className="font-bold text-sm text-emerald">{o.total} ج.م</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-navy/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-navy flex items-center gap-2">
              <FileImage className="w-4 h-4 text-emerald" /> روشتاتي ({prescriptions.length})
            </h2>
            <Link href="/prescription" className="text-xs font-bold text-emerald hover:underline">
              + إرسال روشتة
            </Link>
          </div>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-navy/50">لا توجد روشتات مرسلة بعد.</p>
          ) : (
            <div className="grid gap-3">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="rounded-xl border border-navy/10 p-3.5 grid gap-1">
                  <div className="flex justify-between text-sm font-semibold text-navy">
                    <span>روشتة #{rx.id}</span>
                    <span className="text-emerald text-xs">{rx.status}</span>
                  </div>
                  {rx.estimatedPrice != null && <p className="text-xs font-bold text-emerald">السعر التقديري: {rx.estimatedPrice} ج.م</p>}
                  {rx.pharmacistReply && <p className="text-xs text-navy/70">رد الصيدلي: {rx.pharmacistReply}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CustomerAccountPage() {
  return (
    <div className="pt-28 pb-24 px-4 sm:px-6 min-h-screen bg-ivory">
      <Suspense fallback={<div className="pt-20 text-center text-navy/50 text-sm">جاري التحميل...</div>}>
        <AccountContent />
      </Suspense>
    </div>
  );
}
