"use client";

import { useState } from "react";
import Select from "@/components/ui/Select";
import { createVendor, updateVendor } from "@/lib/vendorApi";

const SUGGESTED_CATEGORIES = [
  "Cloud & Infrastructure",
  "SaaS & Productivity",
  "Security & Compliance",
  "Marketing & Sales",
  "Finance & Legal",
  "HR & Operations",
  "Other",
];

function VendorFormBody({ initialVendor, onSuccess, onClose }) {
  const isEditing = Boolean(initialVendor?.id);
  const categoryOptions = Array.from(
    new Set([
      ...SUGGESTED_CATEGORIES,
      ...(initialVendor?.category ? [initialVendor.category] : []),
    ])
  );
  const [form, setForm] = useState({
    name: initialVendor?.name || "",
    category: initialVendor?.category || SUGGESTED_CATEGORIES[1],
    website: initialVendor?.website || "",
    contactName: initialVendor?.contact?.name || "",
    contactEmail: initialVendor?.contact?.email || "",
    contactPhone: initialVendor?.contact?.phone || "",
    notes: initialVendor?.notes || "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const errors = {};
    if (form.name.trim().length < 2) {
      errors.name = "Vendor name must be at least 2 characters";
    }
    if (form.category.trim().length < 2) {
      errors.category = "Category is required";
    }
    if (
      form.website.trim() &&
      !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(form.website.trim())
    ) {
      errors.website = "Website must start with http:// or https://";
    }
    if (
      form.contactEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())
    ) {
      errors["contact.email"] = "Enter a valid contact email";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      website: form.website.trim(),
      contact: {
        name: form.contactName.trim(),
        email: form.contactEmail.trim(),
        phone: form.contactPhone.trim(),
      },
      notes: form.notes.trim(),
    };

    setSubmitting(true);
    try {
      const res = isEditing
        ? await updateVendor(initialVendor.id, payload)
        : await createVendor(payload);
      onSuccess(res.data);
    } catch (err) {
      const nextErrors = {};
      if (Array.isArray(err.errors)) {
        for (const item of err.errors) {
          if (item.field) nextErrors[item.field] = item.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormError(err.message || "Unable to save vendor");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {isEditing ? "Edit Vendor" : "Add Vendor"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:text-white"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {formError && (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vendor-name" className="block text-sm font-medium text-slate-200">
                Vendor name *
              </label>
              <input
                id="vendor-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                placeholder="Amazon Web Services"
                className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="vendor-category" className="block text-sm font-medium text-slate-200">
                Category *
              </label>
              <Select
                id="vendor-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="mt-1.5 w-full px-3.5 py-2 text-sm"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.category}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vendor-website" className="block text-sm font-medium text-slate-200">
              Website
            </label>
            <input
              id="vendor-website"
              name="website"
              type="url"
              value={form.website}
              onChange={handleChange}
              placeholder="https://aws.amazon.com"
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {fieldErrors.website && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.website}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="contactName" className="block text-sm font-medium text-slate-200">
                Contact name
              </label>
              <input
                id="contactName"
                name="contactName"
                type="text"
                value={form.contactName}
                onChange={handleChange}
                placeholder="Account Rep"
                className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="contactEmail" className="block text-sm font-medium text-slate-200">
                Contact email
              </label>
              <input
                id="contactEmail"
                name="contactEmail"
                type="email"
                value={form.contactEmail}
                onChange={handleChange}
                placeholder="rep@vendor.com"
                className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors["contact.email"] && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors["contact.email"]}</p>
              )}
            </div>
            <div>
              <label htmlFor="contactPhone" className="block text-sm font-medium text-slate-200">
                Contact phone
              </label>
              <input
                id="contactPhone"
                name="contactPhone"
                type="text"
                value={form.contactPhone}
                onChange={handleChange}
                placeholder="+1 555-0100"
                className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="vendor-notes" className="block text-sm font-medium text-slate-200">
              Notes
            </label>
            <textarea
              id="vendor-notes"
              name="notes"
              rows={3}
              value={form.notes}
              onChange={handleChange}
              placeholder="Billing portal details, renewal contact notes..."
              className="rf-input mt-1.5 w-full rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rf-btn-secondary rounded-xl border border-slate-700/80 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Vendor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function VendorFormModal({ open, initialVendor = null, onSuccess, onClose }) {
  if (!open) return null;
  return (
    <VendorFormBody
      key={initialVendor?.id || "new"}
      initialVendor={initialVendor}
      onSuccess={onSuccess}
      onClose={onClose}
    />
  );
}
