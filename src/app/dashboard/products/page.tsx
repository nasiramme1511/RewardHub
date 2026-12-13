"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, ShoppingBag, RefreshCw } from "lucide-react";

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

  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-emerald-700">
          EXPLORE REWARDHUB
        </p>

        <h1 className="text-3xl font-bold text-slate-900">
          Products
        </h1>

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
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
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
          <ShoppingBag
            size={38}
            className="mx-auto mb-4 text-slate-300"
          />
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
            {filteredProducts.map((product) => (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-md"
              >
                {product.imageUrl ? (
                  <div
                    role="img"
                    aria-label={product.name}
                    className="h-48 bg-slate-100 bg-cover bg-center"
                    style={{
                      backgroundImage: `url("${product.imageUrl}")`,
                    }}
                  />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-gradient-to-br from-emerald-50 to-slate-100">
                    <ShoppingBag
                      size={48}
                      className="text-emerald-300"
                    />
                  </div>
                )}

                <div className="p-5">
                  {product.category && (
                    <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      {product.category}
                    </span>
                  )}

                  <h2 className="mt-3 text-lg font-bold text-slate-900">
                    {product.name}
                  </h2>

                  <p className="mt-2 line-clamp-4 text-sm leading-6 text-slate-600">
                    {product.description}
                  </p>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-400">
                      Display price
                    </p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">
                      {currency.format(Number(product.price))}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <p className="mt-8 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
        This catalogue is for product information only. It does not process
        orders, payments, or wallet deductions.
      </p>
    </div>
  );
}