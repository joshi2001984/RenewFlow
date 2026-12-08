"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import {
  createContract,
  updateContract,
  uploadContractDocument,
} from "@/lib/contractApi";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/formatters";

const CATEGORIES = [
  "Cloud & Infrastructure",
  "SaaS & Productivity",
  "Security & Compliance",
  "Marketing & Sales",
  "Finance & Legal",
  "HR & Operations",
  "Other",
];

function computePreviewAnnualized(amountMajorStr, freq) {
  const num = Number(amountMajorStr);
  if (!Number.isFinite(num) || num < 0) return 0;
  const minor = Math.round(num * 100);
  if (freq === "monthly") return minor * 12;
  if (freq === "quarterly") return minor * 4;
  if (freq === "yearly") return minor;
  return 0;
}

function computePreviewDeadline(renewalDateStr, noticeDaysStr) {
  if (!renewalDateStr) return null;
  const ms = new Date(renewalDateStr).getTime();
  if (Number.isNaN(ms)) return null;
  const days = Math.max(0, Math.round(Number(noticeDaysStr) || 0));
  return new Date(ms - days * 24 * 60 * 60 * 1000);
}

export default function ContractForm({
  session,
  meta,
  initialContract = null,
  preselectedVendorId = "",
}) {
  const router = useRouter();
  const isEdit = Boolean(initialContract?.id);

  const defaultVendorId =
    initialContract?.vendorId || preselectedVendorId || meta.vendors?.[0]?.id || "";
  const defaultVendor = meta.vendors?.find((v) => v.id === defaultVendorId);

  function buildInitialState() {
    return {
      title: initialContract?.title || "",
      vendorId: defaultVendorId,
      departmentId: initialContract?.departmentId || "",
      ownerId: initialContract?.ownerId || session?.user?.id || "",
      category:
        initialContract?.category || defaultVendor?.category || CATEGORIES[1],
      description: initialContract?.description || "",
      amountMajor:
        initialContract?.amount !== undefined
          ? (initialContract.amount / 100).toFixed(2)
          : "",
      currency:
        initialContract?.currency || session?.organization?.currency || "USD",
      billingFrequency: initialContract?.billingFrequency || "yearly",
      paymentTerms: initialContract?.paymentTerms || "Net 30",
      startDate:
        toDateInputValue(initialContract?.startDate) ||
        new Date().toISOString().slice(0, 10),
      endDate: toDateInputValue(initialContract?.endDate),
      renewalDate: toDateInputValue(initialContract?.renewalDate),
      noticeDays:
        initialContract?.noticeDays !== undefined
          ? String(initialContract.noticeDays)
          : "30",
      autoRenew:
        initialContract?.autoRenew !== undefined
          ? Boolean(initialContract.autoRenew)
          : true,
      status: initialContract?.status || "active",
      reason: "",
    };
  }

  const [form, setForm] = useState(buildInitialState);
  const [pdfFile, setPdfFile] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const categoryOptions = Array.from(
    new Set([...CATEGORIES, ...(form.category ? [form.category] : [])])
  );

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => {
      const next = {
        ...prev,
        [name]: type === "checkbox" ? checked : value,
      };
      if (name === "vendorId" && !isEdit) {
        const picked = meta.vendors?.find((v) => v.id === value);
        if (picked?.category) {
          next.category = picked.category;
        }
      }
      return next;
    });
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function submitWithStatus(targetStatus) {
    setFormError("");
    const errors = {};

    if (form.title.trim().length < 2) {
      errors.title = "Title must be at least 2 characters";
    }
    if (!form.vendorId) {
      errors.vendorId = "Please select a vendor";
    }
    const parsedAmount = Number(form.amountMajor);
    if (
      form.amountMajor === "" ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 0
    ) {
      errors.amount = "Enter a valid non-negative amount";
    }
    if (!form.startDate) {
      errors.startDate = "Start date is required";
    }
    if (form.endDate && form.startDate && form.endDate < form.startDate) {
      errors.endDate = "End date cannot be earlier than start date";
    }
    if (
      targetStatus !== "draft" &&
      form.billingFrequency !== "one_time" &&
      !form.renewalDate
    ) {
      errors.renewalDate = "Renewal date is required for active recurring contracts";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      title: form.title.trim(),
      vendorId: form.vendorId,
      departmentId: form.departmentId || null,
      ownerId: form.ownerId || null,
      category: form.category.trim(),
      description: form.description.trim(),
      amount: Math.round(parsedAmount * 100),
      currency: form.currency.trim().toUpperCase(),
      billingFrequency: form.billingFrequency,
      paymentTerms: form.paymentTerms.trim(),
      startDate: form.startDate,
      endDate: form.endDate || null,
      renewalDate: form.renewalDate || null,
      noticeDays: Math.max(0, Math.round(Number(form.noticeDays) || 0)),
      autoRenew: Boolean(form.autoRenew),
      status: targetStatus,
      ...(isEdit && form.reason.trim() ? { reason: form.reason.trim() } : {}),
    };

    setSubmitting(true);
    try {
      const res = isEdit
        ? await updateContract(initialContract.id, payload)
        : await createContract(payload);
      const savedId = res.data.id;

      if (!isEdit && pdfFile) {
        try {
          await uploadContractDocument(savedId, pdfFile);
        } catch (uploadErr) {
          setFormError(
            `Contract saved, but PDF upload failed: ${uploadErr.message}`
          );
        }
      }

      router.push(`/contracts/${savedId}`);
      router.refresh();
    } catch (err) {
      const nextErrors = {};
      if (Array.isArray(err.errors)) {
        for (const item of err.errors) {
          if (item.field) nextErrors[item.field] = item.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormError(err.message || "Unable to save contract");
    } finally {
      setSubmitting(false);
    }
  }

  const annualizedMinor = computePreviewAnnualized(
    form.amountMajor,
    form.billingFrequency
  );
  const previewDeadline = computePreviewDeadline(
    form.renewalDate,
    form.noticeDays
  );

  if (!meta.vendors || meta.vendors.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-8 text-center">
        <h2 className="text-lg font-semibold text-white">Create a Vendor First</h2>
        <p className="mt-2 text-sm text-slate-400">
          Every contract must be linked to an active vendor in your workspace.
        </p>
        <Link
          href="/vendors"
          className="mt-5 inline-block rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
        >
          Go to Vendors
        </Link>
      </div>
    );
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitWithStatus(isEdit ? form.status : "active");
        }}
        className="space-y-6"
        noValidate
      >
        {formError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {formError}
          </div>
        )}

        {/* Section 1: Basic */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Basic Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="title" className="block text-sm font-medium text-slate-200">
                Contract title *
              </label>
              <input
                id="title"
                name="title"
                type="text"
                value={form.title}
                onChange={handleChange}
                placeholder="AWS Production Enterprise Plan"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.title}</p>
              )}
            </div>

            <div>
              <label htmlFor="vendorId" className="block text-sm font-medium text-slate-200">
                Vendor *
              </label>
              <select
                id="vendorId"
                name="vendorId"
                value={form.vendorId}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {meta.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              {fieldErrors.vendorId && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.vendorId}</p>
              )}
            </div>

            <div>
              <label htmlFor="category" className="block text-sm font-medium text-slate-200">
                Category *
              </label>
              <select
                id="category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="departmentId" className="block text-sm font-medium text-slate-200">
                Department
              </label>
              <select
                id="departmentId"
                name="departmentId"
                value={form.departmentId}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {meta.departments?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ownerId" className="block text-sm font-medium text-slate-200">
                Contract owner
              </label>
              <select
                id="ownerId"
                name="ownerId"
                value={form.ownerId}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {meta.members?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="description" className="block text-sm font-medium text-slate-200">
                Description / Scope
              </label>
              <textarea
                id="description"
                name="description"
                rows={2}
                value={form.description}
                onChange={handleChange}
                placeholder="Seats included, SLA terms, or billing notes..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Financial */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">Financial Terms</h2>
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-200">
              {form.billingFrequency === "one_time"
                ? "One-time fee (excluded from recurring annual spend)"
                : `Annualized Spend Preview: ${formatMoney(annualizedMinor, form.currency)}`}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="amountMajor" className="block text-sm font-medium text-slate-200">
                Amount ({form.currency}) *
              </label>
              <input
                id="amountMajor"
                name="amountMajor"
                type="number"
                step="0.01"
                min="0"
                value={form.amountMajor}
                onChange={handleChange}
                placeholder="499.00"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.amount}</p>
              )}
            </div>

            <div>
              <label htmlFor="currency" className="block text-sm font-medium text-slate-200">
                Currency
              </label>
              <select
                id="currency"
                name="currency"
                value={form.currency}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {["USD", "INR", "EUR", "GBP", "CAD", "AUD", "SGD"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="billingFrequency" className="block text-sm font-medium text-slate-200">
                Billing frequency
              </label>
              <select
                id="billingFrequency"
                name="billingFrequency"
                value={form.billingFrequency}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="monthly">Monthly (×12)</option>
                <option value="quarterly">Quarterly (×4)</option>
                <option value="yearly">Yearly (×1)</option>
                <option value="one_time">One-time</option>
              </select>
            </div>

            <div>
              <label htmlFor="paymentTerms" className="block text-sm font-medium text-slate-200">
                Payment terms
              </label>
              <input
                id="paymentTerms"
                name="paymentTerms"
                type="text"
                value={form.paymentTerms}
                onChange={handleChange}
                placeholder="Net 30"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-slate-200">
                Start date *
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                value={form.startDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.startDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-slate-200">
                Contract end date
              </label>
              <input
                id="endDate"
                name="endDate"
                type="date"
                value={form.endDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.endDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.endDate}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Renewal */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">Renewal &amp; Notice Window</h2>
            {previewDeadline && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
                Cancellation Deadline:{" "}
                <strong>{formatDate(previewDeadline, "UTC")}</strong>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="renewalDate" className="block text-sm font-medium text-slate-200">
                Renewal date
              </label>
              <input
                id="renewalDate"
                name="renewalDate"
                type="date"
                value={form.renewalDate}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
              {fieldErrors.renewalDate && (
                <p className="mt-1 text-xs text-rose-400">{fieldErrors.renewalDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="noticeDays" className="block text-sm font-medium text-slate-200">
                Notice period (days)
              </label>
              <input
                id="noticeDays"
                name="noticeDays"
                type="number"
                min="0"
                max="365"
                value={form.noticeDays}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  name="autoRenew"
                  checked={form.autoRenew}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-indigo-500"
                />
                Auto-renews unless cancelled
              </label>
            </div>
          </div>

          {isEdit && (
            <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-slate-800">
              <div>
                <label htmlFor="status" className="block text-sm font-medium text-slate-200">
                  Contract status
                </label>
                <select
                  id="status"
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="draft">draft</option>
                  <option value="active">active</option>
                  <option value="pending_renewal">pending_renewal</option>
                  <option value="cancelled">cancelled</option>
                  <option value="archived">archived</option>
                </select>
              </div>
              <div>
                <label htmlFor="reason" className="block text-sm font-medium text-slate-200">
                  Change reason (required for term/amount/status edits)
                </label>
                <input
                  id="reason"
                  name="reason"
                  type="text"
                  value={form.reason}
                  onChange={handleChange}
                  placeholder="e.g., Added 5 seats for Q2"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                {fieldErrors.reason && (
                  <p className="mt-1 text-xs text-rose-400">{fieldErrors.reason}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Section 4: PDF Upload (on create) */}
        {!isEdit && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-3">
            <h2 className="text-base font-semibold text-white">Contract Document (Optional PDF)</h2>
            <p className="text-xs text-slate-400">
              Upload the signed PDF agreement (max 10 MB). Uploading a document lowers the contract&apos;s risk score.
            </p>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-700"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={isEdit ? `/contracts/${initialContract.id}` : "/contracts"}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              disabled={submitting}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white"
            >
              Reset
            </button>
          </div>

          <div className="flex items-center gap-3">
            {!isEdit && (
              <button
                type="button"
                onClick={() => submitWithStatus("draft")}
                disabled={submitting}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-50"
              >
                Save Draft
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : isEdit
                ? "Save Changes"
                : "Save Contract"}
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset contract form?"
        description="This will discard your unsaved entries in this form."
        confirmLabel="Reset Form"
        danger
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          setForm(buildInitialState());
          setPdfFile(null);
          setFieldErrors({});
          setFormError("");
          setResetConfirmOpen(false);
        }}
      />
    </>
  );
}
