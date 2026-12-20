"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, LayoutGrid, Search, X } from "lucide-react";
import CategoryCard from "./CategoryCard";
import ProductGrid from "./ProductGrid";
import { SEED_CATEGORIES } from "../data/categories";
import { PRODUCTS as SEED_PRODUCTS } from "../data/products";
import { OFFERS as SEED_OFFERS } from "../data/offers";
import { loadCategories, getActiveCategories, countProductsInCategory } from "../lib/categoriesStore";
import { loadProducts } from "../lib/productsStore";
import { loadOffers, getActiveOffersMap } from "../lib/offersStore";

// صفحة "كل الأقسام" مع شريط بحث شامل في جميع منتجات الصيدلية من كل الأقسام.
export default function AllCategoriesClient() {
  const [mounted, setMounted] = useState(false);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [offersMap, setOffersMap] = useState({});
  const [query, setQuery] = useState("");

  useEffect(() => {
    (async () => {
      const [cats, prods, offers] = await Promise.all([
        loadCategories(SEED_CATEGORIES),
        loadProducts(SEED_PRODUCTS),
        loadOffers(SEED_OFFERS),
      ]);
      setCategories(getActiveCategories(cats));
      setProducts(prods.filter((p) => p.isActive !== false));
      setOffersMap(getActiveOffersMap(offers));
      setMounted(true);
    })();
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [products, query]);

  const isSearching = query.trim().length > 0;

  return (
    <div className="pt-28 pb-20 px-4 sm:px-6 min-h-screen bg-ivory">
      <div className="mx-auto max-w-6xl">
        <nav aria-label="Breadcrumb" className="mb-5 sm:mb-6">
          <ol className="flex items-center gap-1.5 text-xs sm:text-sm text-navy/50 flex-wrap">
            <li>
              <Link href="/" className="hover:text-emerald transition-colors">
                الرئيسية
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronLeft className="w-3.5 h-3.5" />
            </li>
            <li className="text-navy font-semibold" aria-current="page">
              كل الأقسام
            </li>
          </ol>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8 sm:mb-10">
          <div className="text-center sm:text-right">
            <h1 className="font-display font-bold text-navy text-2xl sm:text-3xl">كل الأقسام</h1>
            <p className="text-navy/60 mt-2 max-w-xl mx-auto sm:mx-0">اختر القسم اللي يناسبك أو ابحث مباشرة عن أي منتج.</p>
            {mounted && (
              <p className="text-xs sm:text-sm text-emerald font-semibold mt-2">
                {isSearching ? `${searchResults.length} نتيجة بحث` : `${categories.length} قسم`}
              </p>
            )}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-navy/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن أي منتج أو دواء..."
              aria-label="ابحث في جميع المنتجات"
              className="w-full rounded-full bg-white border border-navy/10 pr-11 pl-10 py-3 text-sm text-navy placeholder:text-navy/40 focus:outline-none focus:ring-2 focus:ring-emerald/40 shadow-sm"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-navy/40 hover:text-navy"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {isSearching ? (
          <ProductGrid
            products={searchResults}
            offersMap={offersMap}
            emptyMessage="مفيش منتجات مطابقة لبحثك — جرّب كلمة تانية أو تصفّح الأقسام."
          />
        ) : mounted && categories.length === 0 ? (
          <div className="text-center py-16 text-navy/50 text-sm sm:text-base">
            <LayoutGrid className="w-10 h-10 mx-auto mb-3 text-navy/25" />
            مفيش أقسام متاحة حاليًا.
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {categories.map((c) => (
              <CategoryCard key={c.id} category={c} count={countProductsInCategory(products, c.name)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
