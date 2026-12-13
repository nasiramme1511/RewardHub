"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ShoppingBag,
  Plus,
  RefreshCw,
  Pencil,
  Send,
  Archive,
  X,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string | null;
  category: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  createdAt: string;
};

const emptyForm = {
  name: "",
  description: "",
  price: "",
  imageUrl: "",
  category: "",
};

async function readResponse(response: Response) {
  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json");

  if (!isJson) {
    throw new Error("The server returned an unexpected response.");
  }

  return response.json();
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyProduct, setBusyProduct] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/products");
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Unable to load products.");
      }

      setProducts(data.products || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialProducts() {
      try {
        const response = await fetch("/api/admin/products");
        const data = await readResponse(response);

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

    void loadInitialProducts();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateForm(field: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function startEditing(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      price: product.price,
      imageUrl: product.imageUrl || "",
      category: product.category || "",
    });

    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/products", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
        }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Unable to save product.");
      }

      setMessage(data.message);
      cancelEditing();
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    product: Product,
    status: "PUBLISHED" | "ARCHIVED"
  ) {
    const action = status === "PUBLISHED" ? "publish" : "archive";

    if (!window.confirm(`Are you sure you want to ${action} this product?`)) {
      return;
    }

    setBusyProduct(product.id);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: product.id, status }),
      });

      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Unable to update product.");
      }

      setMessage(data.message);
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setBusyProduct(null);
    }
  }

  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });

  const counts = {
    total: products.length,
    drafts: products.filter((p) => p.status === "DRAFT").length,
    published: products.filter((p) => p.status === "PUBLISHED").length,
    archived: products.filter((p) => p.status === "ARCHIVED").length,
  };

  return (
    <div>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-blue-700">
          ADMINISTRATION
        </p>

        <h1 className="text-3xl font-bold text-slate-900">
          Product Management
        </h1>

        <p className="mt-2 text-slate-600">
          Create products and manage what users see in the catalogue.
        </p>
      </div>

      {message && (
        <div className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Products", value: counts.total },
          { label: "Drafts", value: counts.drafts },
          { label: "Published", value: counts.published },
          { label: "Archived", value: counts.archived },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
              {editingId ? <Pencil size={22} /> : <Plus size={22} />}
            </div>

            <div>
              <h2 className="font-semibold text-slate-900">
                {editingId ? "Edit Product" : "Create a Product"}
              </h2>
              <p className="text-sm text-slate-500">
                {editingId
                  ? "Update the product information."
                  : "New products are saved as drafts."}
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={cancelEditing}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Cancel editing"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <form onSubmit={saveProduct} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Product name
            </label>
            <input
              value={form.name}
              onChange={(e) => updateForm("name", e.target.value)}
              required
              minLength={2}
              maxLength={120}
              placeholder="Example: Digital Learning Guide"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => updateForm("description", e.target.value)}
              required
              minLength={10}
              maxLength={5000}
              rows={4}
              placeholder="Describe the product accurately."
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Display price (USD)
              </label>
              <input
                type="number"
                value={form.price}
                onChange={(e) => updateForm("price", e.target.value)}
                required
                min="0"
                max="1000000"
                step="0.01"
                placeholder="25.00"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Category (optional)
              </label>
              <input
                value={form.category}
                onChange={(e) => updateForm("category", e.target.value)}
                maxLength={60}
                placeholder="Education, Technology, etc."
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Image URL (optional)
            </label>
            <input
              type="url"
              value={form.imageUrl}
              onChange={(e) => updateForm("imageUrl", e.target.value)}
              placeholder="https://example.com/product-image.jpg"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <p className="mt-1 text-xs text-slate-400">
              Use an image URL beginning with https:// or http://.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus size={17} />
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Create Draft Product"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={cancelEditing}
                className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="text-blue-600" size={23} />
            <div>
              <h2 className="font-semibold text-slate-900">
                All Products
              </h2>
              <p className="text-sm text-slate-500">
                {products.length} product(s) in the catalogue.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadProducts()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading products...
          </p>
        ) : products.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No products have been created yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">
                      {product.name}
                    </h3>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        product.status === "PUBLISHED"
                          ? "bg-green-100 text-green-700"
                          : product.status === "ARCHIVED"
                            ? "bg-slate-100 text-slate-600"
                            : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {product.status}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-slate-500">
                    {product.category || "Uncategorized"} ·{" "}
                    {currency.format(Number(product.price))}
                  </p>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                    {product.description}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  {product.status !== "ARCHIVED" && (
                    <button
                      type="button"
                      onClick={() => startEditing(product)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>
                  )}

                  {product.status === "DRAFT" && (
                    <button
                      type="button"
                      disabled={busyProduct === product.id}
                      onClick={() =>
                        void updateStatus(product, "PUBLISHED")
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      <Send size={15} />
                      Publish
                    </button>
                  )}

                  {product.status === "PUBLISHED" && (
                    <button
                      type="button"
                      disabled={busyProduct === product.id}
                      onClick={() =>
                        void updateStatus(product, "ARCHIVED")
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Archive size={15} />
                      Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}