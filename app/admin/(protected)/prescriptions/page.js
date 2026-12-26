"use client";

import { useEffect, useRef, useState } from "react";
import { FileImage, Phone, MapPin, Save, Trash2, X } from "lucide-react";
import ConfirmDialog from "../../../../components/admin/ConfirmDialog";
import { useToast } from "../../../../components/admin/Toast";
import { adminFetch } from "../../../../lib/adminFetch";

const STATUSES = ["pending", "reviewed", "preparing", "ready", "completed", "cancelled"];
const STATUS_LABELS = {
  pending: "قيد المراجعة",
  reviewed: "تمت المراجعة",
  preparing: "جاري التجهيز",
  ready: "جاهزة للتوصيل",
  completed: "تم التسليم",
  cancelled: "ملغاة",
};
const STATUS_STYLES = {
  pending: "bg-gold/10 text-gold",
  reviewed: "bg-blue-50 text-blue-600",
  preparing: "bg-indigo-50 text-indigo-600",
  ready: "bg-emerald/15 text-emerald",
  completed: "bg-emerald/15 text-emerald",
  cancelled: "bg-red-50 text-red-500",
};

export default function AdminPrescriptionsPage() {
  const { show } = useToast();
  const showRef = useRef(show);
  showRef.current = show;

  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [zoomImage, setZoomImage] = useState(null);

  useEffect(() => {
    adminFetch("/api/prescriptions")
      .then((list) => {
        setPrescriptions(list);
        const initDrafts = {};
        for (const p of list) {
          initDrafts[p.id] = {
            status: p.status,
            estimatedPrice: p.estimatedPrice != null ? String(p.estimatedPrice) : "",
            pharmacistReply: p.pharmacistReply || "",
          };
        }
        setDrafts(initDrafts);
      })
      .catch((err) => showRef.current(err.message || "حصل خطأ أثناء تحميل الروشتات", "error"))
      .finally(() => setLoading(false));
  }, []);

  const updateDraft = (id, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), [field]: value },
    }));
  };

  const handleSave = async (id) => {
    const d = drafts[id];
    if (!d) return;
    setSavingId(id);
    try {
      const updated = await adminFetch(`/api/prescriptions/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          status: d.status,
          estimatedPrice: d.estimatedPrice === "" ? null : Number(d.estimatedPrice),
          pharmacistReply: d.pharmacistReply,
        }),
      });
      setPrescriptions((prev) => prev.map((p) => (p.id === id ? updated : p)));
      show("تم حفظ رد الصيدلي وإرسال إشعار للعميل", "success");
    } catch (err) {
      show(err.message || "حصل خطأ أثناء الحفظ", "error");
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDelete) return;
    try {
      await adminFetch(`/api/prescriptions/${confirmDelete.id}`, { method: "DELETE" });
      setPrescriptions((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      show("تم حذف الروشتة", "success");
    } catch (err) {
      show(err.message || "حصل خطأ أثناء الحذف", "error");
    }
    setConfirmDelete(null);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8">
        <h1 className="font-display font-bold text-navy text-xl">الروشتات الطبية</h1>
        <p className="text-xs text-navy/50 mt-1">{prescriptions.length} روشتة مرسلة من العملاء</p>
      </div>

      {loading ? (
        <p className="text-center text-navy/40 py-16 text-sm">جاري التحميل...</p>
      ) : prescriptions.length === 0 ? (
        <div className="rounded-2xl bg-white border border-navy/10 border-dashed p-10 text-center text-navy/50 text-sm">
          <FileImage className="w-8 h-8 mx-auto mb-2 text-navy/30" />
          مفيش روشتات مرسلة لسه.
        </div>
      ) : (
        <div className="grid gap-4">
          {prescriptions.map((rx) => {
            const d = drafts[rx.id] || {
              status: rx.status,
              estimatedPrice: rx.estimatedPrice != null ? String(rx.estimatedPrice) : "",
              pharmacistReply: rx.pharmacistReply || "",
            };
            return (
              <div key={rx.id} className="rounded-2xl bg-white border border-navy/10 p-5 grid md:grid-cols-[180px_1fr] gap-5">
                <div>
                  {rx.imageUrl ? (
                    <button type="button" onClick={() => setZoomImage(rx.imageUrl)} className="block w-full rounded-xl overflow-hidden border border-navy/10 hover:opacity-90">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={rx.imageUrl} alt={`روشتة #${rx.id}`} className="w-full h-44 object-cover" />
                    </button>
                  ) : (
                    <div className="w-full h-44 rounded-xl bg-mist flex items-center justify-center text-navy/40 text-xs">
                      بدون صورة
                    </div>
                  )}
                </div>

                <div className="grid gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-navy">روشتة #{rx.id}</span>
                      <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${STATUS_STYLES[rx.status] || "bg-navy/10 text-navy"}`}>
                        {STATUS_LABELS[rx.status] || rx.status}
                      </span>
                    </div>
                    <button type="button" onClick={() => setConfirmDelete(rx)} aria-label="حذف" className="p-2 text-navy/40 hover:text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-sm text-navy/75 grid sm:grid-cols-2 gap-2">
                    <p className="font-semibold text-navy">{rx.customerName}</p>
                    <p className="flex items-center gap-1.5" dir="ltr">
                      <Phone className="w-3.5 h-3.5 text-emerald" /> {rx.customerPhone}
                    </p>
                  </div>

                  {rx.customerAddress && (
                    <p className="text-xs text-navy/60 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald shrink-0" />
                      {rx.customerAddress}
                    </p>
                  )}

                  {rx.notes && (
                    <p className="text-xs text-navy/70 bg-navy/[0.03] rounded-xl p-3">ملاحظات العميل: {rx.notes}</p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-navy/5">
                    <div>
                      <label className="block text-xs font-semibold text-navy/60 mb-1">الحالة</label>
                      <select
                        value={d.status}
                        onChange={(e) => updateDraft(rx.id, "status", e.target.value)}
                        className="w-full rounded-xl border border-navy/10 px-3 py-2 text-sm bg-white"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy/60 mb-1">السعر التقديري (ج.م)</label>
                      <input
                        type="number"
                        min="0"
                        value={d.estimatedPrice}
                        onChange={(e) => updateDraft(rx.id, "estimatedPrice", e.target.value)}
                        placeholder="مثال: 250"
                        className="w-full rounded-xl border border-navy/10 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy/60 mb-1">رد الصيدلي للعميل</label>
                    <textarea
                      rows={2}
                      value={d.pharmacistReply}
                      onChange={(e) => updateDraft(rx.id, "pharmacistReply", e.target.value)}
                      placeholder="اكتب توفر الأصناف أو البدائل أو وقت التوصيل..."
                      className="w-full rounded-xl border border-navy/10 px-3 py-2 text-sm resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={savingId === rx.id}
                    onClick={() => handleSave(rx.id)}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald text-ivory px-5 py-2.5 text-sm font-semibold hover:bg-navy transition-colors w-fit disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {savingId === rx.id ? "جاري الحفظ..." : "حفظ وإرسال إشعار للعميل"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {zoomImage && (
        <div className="fixed inset-0 z-50 bg-navy/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setZoomImage(null)}>
          <button type="button" onClick={() => setZoomImage(null)} className="absolute top-5 left-5 rounded-full bg-white text-navy p-2">
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomImage} alt="تكبير الروشتة" className="max-h-[90vh] max-w-full rounded-2xl object-contain" />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="حذف الروشتة؟"
        message="هيتم حذف الروشتة وصورتها نهائيًا."
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
