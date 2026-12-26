"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, ChevronRight, Upload } from "lucide-react";
import Seal from "../../components/Seal";

export default function PrescriptionUploadPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  useEffect(() => {
    fetch("/api/customer/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          if (data.profile.name) setName(data.profile.name);
          if (data.profile.phone) setPhone(data.profile.phone);
          if (data.profile.address) setAddress(data.profile.address);
        }
      })
      .catch(() => {});
  }, []);

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("من فضلك أدخل اسمك بالكامل");
      return;
    }
    if (!/^01[0125]\d{8}$/.test(phone.trim())) {
      setError("أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)");
      return;
    }
    if (!file) {
      setError("من فضلك صوّر أو اختر صورة الروشتة الأول");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("customerName", name.trim());
      formData.append("customerPhone", phone.trim());
      formData.append("customerAddress", address.trim());
      formData.append("notes", notes.trim());

      const res = await fetch("/api/prescriptions", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "حصل خطأ أثناء رفع الروشتة");
      } else {
        setCreated(data);
      }
    } catch {
      setError("تعذّر الاتصال بالسيرفر — حاول مرة أخرى");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="pt-32 pb-24 px-4 sm:px-6 min-h-[70vh] bg-ivory flex flex-col items-center text-center">
        <CheckCircle2 className="w-16 h-16 text-emerald mb-4" />
        <h1 className="font-display font-bold text-2xl text-navy mb-2">تم إرسال الروشتة بنجاح</h1>
        <p className="text-sm font-bold text-emerald bg-emerald/10 rounded-full px-4 py-1.5 mb-3">
          رقم الروشتة: #{created.id}
        </p>
        <p className="text-navy/60 max-w-md mb-8 text-sm">
          وصلت الروشتة للصيدلي المختص، وهيتم مراجعتها والرد عليك بتوفر الأصناف والسعر في أقرب وقت.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/account" className="rounded-full bg-navy text-ivory px-6 py-3 text-sm font-semibold hover:bg-emerald transition-colors">
            متابعة روشتاتي
          </Link>
          <Link href="/" className="rounded-full bg-emerald text-ivory px-6 py-3 text-sm font-semibold hover:bg-navy transition-colors">
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-28 pb-24 px-4 sm:px-6 min-h-screen bg-ivory">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-navy/60 hover:text-emerald mb-6">
          <ChevronRight className="w-4 h-4" />
          العودة للرئيسية
        </Link>

        <div className="flex flex-col items-center text-center mb-8">
          <Seal className="w-12 h-12 mb-3" />
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy">أرسل روشتتك الطبية</h1>
          <p className="text-navy/60 text-sm mt-2 max-w-md">
            صوّر الروشتة بالكاميرا أو ارفع صورتها من جهازك، وهيتواصل معاك الصيدلي بتوفر الأدوية والسعر.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl bg-white border border-navy/10 shadow-[0_15px_40px_rgba(14,42,74,0.08)] p-6 sm:p-8 grid gap-4">
          <label className="cursor-pointer rounded-2xl border-2 border-dashed border-emerald/30 bg-mist/60 p-6 flex flex-col items-center justify-center text-center hover:border-emerald transition-colors">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="معاينة الروشتة" className="max-h-60 rounded-xl object-contain mb-3" />
            ) : (
              <Camera className="w-10 h-10 text-emerald mb-2" />
            )}
            <span className="font-display font-semibold text-sm text-navy">
              {preview ? "اضغط لتغيير صورة الروشتة" : "اضغط لتصوير أو اختيار صورة الروشتة"}
            </span>
            <span className="text-xs text-navy/50 mt-1">JPG / PNG / WebP — حتى 5 ميجابايت</span>
            <input type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-2">الاسم بالكامل</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أحمد محمد"
                className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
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
                className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-2">عنوان التوصيل (اختياري)</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الحي، الشارع، رقم العقار..."
              className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-2">ملاحظات للصيدلي (اختياري)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: لو صنف غير متوفر اقترح بديل..."
              className="w-full rounded-xl border border-navy/10 px-4 py-3 text-sm resize-none"
            />
          </div>

          {error && <p className="text-sm text-red-500 bg-red-50 rounded-xl px-4 py-3">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald text-ivory px-7 py-3.5 font-semibold hover:bg-navy transition-colors disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            {submitting ? "جاري رفع الروشتة..." : "إرسال الروشتة للصيدلي"}
          </button>
        </form>
      </div>
    </div>
  );
}
