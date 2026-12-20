"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronRight, Clock, MessageCircle, Package, Search, Truck, XCircle } from "lucide-react";
import Seal from "../../components/Seal";
import { waLink } from "../../data/site";

const STEPS = [
  { id: "pending", label: "تم استلام الطلب", desc: "في انتظار مراجعة الصيدلي" },
  { id: "confirmed", label: "تم تأكيد الطلب", desc: "تمت مراجعة الأصناف وتأكيد التوفر" },
  { id: "processing", label: "جاري التجهيز", desc: "يتم تحضير وتغليف طلبك الآن" },
  { id: "completed", label: "تم التسليم", desc: "نتمنى لكم دوام الصحة والعافية" },
];

const STEP_INDEX = { pending: 0, confirmed: 1, processing: 2, completed: 3 };

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") || "";
  const initialPhone = searchParams.get("phone") || "";

  const [orderId, setOrderId] = useState(initialId);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  const performLookup = useCallback(async (idVal, phoneVal) => {
    const trimmedId = String(idVal || "").trim();
    const trimmedPhone = String(phoneVal || "").trim();
    if (!trimmedId || !trimmedPhone) {
      setError("أدخل رقم الطلب ورقم الموبايل المسجّل به");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?id=${encodeURIComponent(trimmedId)}&phone=${encodeURIComponent(trimmedPhone)}`,
        { cache: "no-store" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOrder(null);
        setError(data.error || "تعذّر العثور على الطلب");
      } else {
        setOrder(data);
      }
    } catch {
      setError("تعذّر الاتصال بالسيرفر — حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId && initialPhone) {
      performLookup(initialId, initialPhone);
    }
  }, [initialId, initialPhone, performLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    performLookup(orderId, phone);
  };

  const currentStep = order && order.status in STEP_INDEX ? STEP_INDEX[order.status] : 0;
  const isCancelled = order?.status === "cancelled";

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/categories" className="inline-flex items-center gap-1.5 text-sm text-navy/60 hover:text-emerald mb-6">
        <ChevronRight className="w-4 h-4" />
        العودة للمتجر
      </Link>

      <div className="flex flex-col items-center text-center mb-8">
        <Seal className="w-12 h-12 mb-3" />
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy">تتبّع حالة طلبك</h1>
        <p className="text-navy/60 text-sm mt-2 max-w-md">
          أدخل رقم الطلب ورقم الموبايل المستخدم وقت الطلب لمتابعة حالته مباشرة.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white/80 backdrop-blur-md border border-white/70 shadow-[0_15px_40px_rgba(14,42,74,0.08)] p-6 sm:p-8 grid gap-4"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-navy mb-2">رقم الطلب</label>
            <input
              type="number"
              min="1"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="مثال: 15"
              dir="ltr"
              className="w-full rounded-xl bg-white border border-navy/10 px-4 py-3 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-emerald/40"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-navy mb-2">رقم الموبايل</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01xxxxxxxxx"
              dir="ltr"
              className="w-full rounded-xl bg-white border border-navy/10 px-4 py-3 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-emerald/40"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald text-ivory px-7 py-3.5 font-semibold hover:bg-navy transition-colors disabled:opacity-60"
        >
          <Search className="w-4 h-4" />
          {loading ? "جاري البحث..." : "عرض حالة الطلب"}
        </button>
      </form>

      {order && (
        <div className="mt-8 rounded-3xl bg-white border border-navy/10 shadow-[0_12px_35px_rgba(14,42,74,0.06)] p-6 sm:p-8 grid gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-navy/10">
            <div>
              <h2 className="font-display font-bold text-lg text-navy">طلب #{order.id}</h2>
              {order.createdAt && (
                <p className="text-xs text-navy/50 mt-0.5">
                  بتاريخ {new Date(order.createdAt).toLocaleDateString("ar-EG")}
                </p>
              )}
            </div>
            <span className="font-display font-bold text-emerald text-lg">{order.total} ج.م</span>
          </div>

          {isCancelled ? (
            <div className="flex items-center gap-3 rounded-2xl bg-red-50 text-red-600 p-4 text-sm font-semibold">
              <XCircle className="w-5 h-5 shrink-0" />
              تم إلغاء هذا الطلب. تواصل معنا عبر واتساب لأي استفسار.
            </div>
          ) : (
            <div className="grid gap-4">
              {STEPS.map((st, idx) => {
                const reached = idx <= currentStep;
                const Icon = idx === 0 ? Clock : idx === 1 ? CheckCircle2 : idx === 2 ? Package : Truck;
                return (
                  <div key={st.id} className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        reached ? "bg-emerald text-ivory" : "bg-navy/5 text-navy/30"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${reached ? "text-navy" : "text-navy/40"}`}>{st.label}</p>
                      <p className={`text-xs mt-0.5 ${reached ? "text-navy/60" : "text-navy/30"}`}>{st.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {order.items?.length > 0 && (
            <div className="pt-4 border-t border-navy/10 grid gap-2">
              <h3 className="text-xs font-bold text-navy/50 mb-1">الأصناف المطلوبة</h3>
              {order.items.map((it, i) => (
                <div key={i} className="flex justify-between text-sm text-navy/75">
                  <span>
                    {it.productName} × {it.quantity}
                  </span>
                  <span>{it.price * it.quantity} ج.م</span>
                </div>
              ))}
            </div>
          )}

          <a
            href={waLink(`مرحبًا، أستفسر عن طلبي رقم #${order.id}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-white py-3 text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <MessageCircle className="w-4 h-4" />
            تواصل مع الصيدلية بخصوص الطلب
          </a>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <div className="pt-28 pb-24 px-4 sm:px-6 min-h-screen bg-ivory">
      <Suspense fallback={<div className="text-center text-navy/50 py-16 text-sm">جاري التحميل...</div>}>
        <TrackOrderContent />
      </Suspense>
    </div>
  );
}
