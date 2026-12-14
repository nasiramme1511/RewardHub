"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  ShoppingBag,
  RefreshCw,
  X,
  ZoomIn,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string | null;
  category: string | null;
  createdAt: string;
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      try {
        const response = await fetch("/api/products");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load products.");
        }

        if (!cancelled) {
          setProducts(data.products || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  const closePreview = useCallback(() => {
    setSelectedProduct(null);
  }, []);

  useEffect(() => {
    if (!selectedProduct) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closePreview();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedProduct, closePreview]);

  function markImageBroken(productId: string) {
    setBrokenImages((current) =>
      current[productId] ? current : { ...current, [productId]: true }
    );
  }

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          products
            .map((product) => product.category)
            .filter((value): value is string => Boolean(value))
        )
      ).sort(),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        (product.category || "").toLowerCase().includes(query);

      const matchesCategory =
        category === "ALL" || product.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, category]);

  const currency = useMemo(
    () =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }),
    []
  );

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-emerald-700">
          EXPLORE REWARDHUB
        </p>

        <h1 className="text-3xl font-bold text-slate-900">Products</h1>

        <p className="mt-2 text-slate-600">
          Explore products available in the RewardHub catalogue.
        </p>
      </div>

      <div className="mb-7 grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter by category"
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500"
        >
          <option value="ALL">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <RefreshCw className="mx-auto mb-3 animate-spin text-emerald-600" />
          <p className="text-sm text-slate-500">
            Loading the product catalogue...
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <ShoppingBag size={38} className="mx-auto mb-4 text-slate-300" />
          <h2 className="font-semibold text-slate-800">
            {products.length === 0
              ? "No products available yet"
              : "No matching products"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {products.length === 0
              ? "Published products will appear here when they become available."
              : "Try changing your search or category filter."}
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {filteredProducts.length} product(s) found
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => {
              const hasValidImage =
                Boolean(product.imageUrl) && !brokenImages[product.id];

              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    aria-label={`View full-size preview of ${product.name}`}
                    className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-100 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
                  >
                    {hasValidImage ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.imageUrl!}
                          alt={product.name}
                          loading="lazy"
                          onError={() => markImageBroken(product.id)}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          <ZoomIn size={13} />
                          Preview
                        </span>
                      </>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-emerald-50 to-slate-100 px-4 text-center">
                        <ShoppingBag size={42} className="text-emerald-300" />
                        <span className="text-xs font-medium text-slate-400">
                          Image unavailable
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    {product.category && (
                      <span className="inline-block w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        {product.category}
                      </span>
                    )}

                    <h2 className="mt-3 text-lg font-bold text-slate-900">
                      {product.name}
                    </h2>

                    <p className="mt-2 line-clamp-4 text-sm leading-6 text-slate-600">
                      {product.description}
                    </p>

                    <div className="mt-auto pt-5">
                      <div className="border-t border-slate-100 pt-4">
                        <p className="text-xs text-slate-400">Display price</p>
                        <p className="mt-1 text-xl font-bold text-emerald-700">
                          {currency.format(Number(product.price))}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-8 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
        This catalogue is for product information only. It does not process
        orders, payments, or wallet deductions.
      </p>

      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-preview-title"
          onClick={closePreview}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl lg:grid lg:grid-cols-[1.25fr_1fr]"
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closePreview}
              aria-label="Close product preview"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-900/75 text-white backdrop-blur-sm transition hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X size={18} />
            </button>

            <div className="flex min-h-[240px] items-center justify-center bg-slate-950 p-3 sm:min-h-[340px] sm:p-5">
              {selectedProduct.imageUrl && !brokenImages[selectedProduct.id] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  onError={() => markImageBroken(selectedProduct.id)}
                  className="max-h-[60vh] w-full rounded-lg object-contain lg:max-h-[75vh]"
                />
              ) : (
                <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-lg bg-slate-900 text-slate-400">
                  <ShoppingBag size={48} className="text-slate-500" />
                  <span className="text-sm font-medium">
                    Product image unavailable
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col overflow-y-auto p-6">
              {selectedProduct.category && (
                <span className="inline-block w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {selectedProduct.category}
                </span>
              )}

              <h2
                id="product-preview-title"
                className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl"
              >
                {selectedProduct.name}
              </h2>

              <div className="mt-4 border-y border-slate-100 py-3">
                <p className="text-xs text-slate-400">Display price</p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {currency.format(Number(selectedProduct.price))}
                </p>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">
                {selectedProduct.description}
              </p>

              <p className="mt-auto pt-6 text-xs leading-5 text-slate-400">
                Informational product preview only. Purchasing and checkout are
                not enabled.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
