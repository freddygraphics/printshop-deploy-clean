"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  List,
  Calendar,
  FileText,
  Image as ImageIcon,
  Store,
  Truck,
  X,
  ZoomIn,
  Paperclip,
  ChevronRight,
} from "lucide-react";

import { formatOrderNumber } from "@/lib/order-number";

const STATUS = {
  Pending: "bg-yellow-100 text-yellow-700",
  Design: "bg-blue-100 text-blue-700",
  Proofing: "bg-purple-100 text-purple-700",
  Approved: "bg-teal-100 text-teal-700",
  Production: "bg-orange-100 text-orange-700",
  Ready: "bg-green-100 text-green-700",
  Delivered: "bg-gray-200 text-gray-700",
  Cancelled: "bg-red-100 text-red-700",
};

const SELECT_STYLE =
  "rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getPayment(job) {
  if (job.websiteOrderId) {
    return job.websiteOrder?.workflow?.paymentStatus || "Unknown";
  }

  return job.invoice?.paymentStatus || "Unknown";
}

function getTotal(job) {
  const value = job.websiteOrderId
    ? job.websiteOrder?.customFields?.pricing?.total
    : job.invoice?.total;

  if (value == null || !Number.isFinite(Number(value))) {
    return "-";
  }

  return Number(value).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

export default function SearchResults({ jobs, onOpen }) {
  const [view, setView] = useState("list");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [fulfillment, setFulfillment] = useState("all");
  const [dateRange, setDateRange] = useState("all");
  const [sort, setSort] = useState("newest");
  const [preview, setPreview] = useState(null);

  // CLOSE IMAGE PREVIEW

  useEffect(() => {
    if (!preview) return;

    const handleKey = (event) => {
      if (event.key === "Escape") {
        setPreview(null);
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => window.removeEventListener("keydown", handleKey);
  }, [preview]);

  // FILTER JOBS

  const filtered = jobs
    .filter((job) => {
      if (status !== "all" && job.status !== status) {
        return false;
      }

      if (source === "online" && !job.websiteOrderId) {
        return false;
      }

      if (source === "invoice" && !job.invoiceId) {
        return false;
      }

      if (fulfillment !== "all" && job.fulfillmentMethod !== fulfillment) {
        return false;
      }

      if (dateRange !== "all") {
        const created = new Date(job.createdAt);
        const start = new Date();

        start.setHours(0, 0, 0, 0);

        if (dateRange === "7") {
          start.setDate(start.getDate() - 6);
        }

        if (dateRange === "30") {
          start.setDate(start.getDate() - 29);
        }

        if (dateRange === "year") {
          start.setMonth(0, 1);
        }

        if (Number.isNaN(created.getTime()) || created < start) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) =>
      sort === "newest"
        ? new Date(b.createdAt) - new Date(a.createdAt)
        : new Date(a.createdAt) - new Date(b.createdAt),
    );

  function clearFilters() {
    setStatus("all");
    setSource("all");
    setFulfillment("all");
    setDateRange("all");
    setSort("newest");
  }

  return (
    <div className="space-y-4">
      {/* FILTERS */}

      <div className="rounded-xl border bg-white p-4 flex flex-wrap items-center gap-3">
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={SELECT_STYLE}
        >
          <option value="all">All Status</option>

          {Object.keys(STATUS).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>

        <select
          aria-label="Order source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className={SELECT_STYLE}
        >
          <option value="all">All Sources</option>
          <option value="online">Online Orders</option>
          <option value="invoice">Invoice Jobs</option>
        </select>

        <select
          aria-label="Fulfillment"
          value={fulfillment}
          onChange={(e) => setFulfillment(e.target.value)}
          className={SELECT_STYLE}
        >
          <option value="all">All Fulfillment</option>
          <option value="pickup">Local Pickup</option>
          <option value="shipping">Shipping</option>
        </select>

        <select
          aria-label="Date range"
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value)}
          className={SELECT_STYLE}
        >
          <option value="all">All Dates</option>
          <option value="today">Today</option>
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="year">This Year</option>
        </select>

        <select
          aria-label="Sort results"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className={SELECT_STYLE}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>

        <button
          type="button"
          onClick={clearFilters}
          className="text-sm font-medium text-blue-600 hover:underline"
        >
          Clear Filters
        </button>
      </div>

      {/* HEADER */}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Search Results</h2>

          <p className="text-sm text-gray-500">
            {filtered.length} of {jobs.length} results
          </p>
        </div>

        {/* VIEW SWITCH */}

        <div className="flex rounded-lg border bg-white p-1 gap-1">
          <button
            type="button"
            title="List View"
            aria-label="List View"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
            className={`p-2 rounded-md ${
              view === "list" ? "bg-blue-50 text-blue-600" : "text-gray-500"
            }`}
          >
            <List size={20} />
          </button>

          <button
            type="button"
            title="Grid View"
            aria-label="Grid View"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
            className={`p-2 rounded-md ${
              view === "grid" ? "bg-blue-50 text-blue-600" : "text-gray-500"
            }`}
          >
            <LayoutGrid size={20} />
          </button>
        </div>
      </div>

      {/* EMPTY RESULTS */}

      {!filtered.length && (
        <div className="rounded-xl border bg-white p-12 text-center">
          <h3 className="font-semibold text-lg">No jobs found</h3>

          <p className="mt-2 text-sm text-gray-500">
            Try another search or clear the filters.
          </p>
        </div>
      )}

      {/* RESULTS */}

      <div
        className={
          view === "grid"
            ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4"
            : "space-y-3"
        }
      >
        {filtered.map((job) => {
          const online = Boolean(job.websiteOrderId);

          const files = job.files || [];

          const images = files.filter(
            (file) =>
              file.type?.startsWith("image/") ||
              /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name || ""),
          );

          const image = images.find((file) => file.isDefault) || images[0];

          const items = online
            ? job.items || []
            : job.invoice?.invoiceItems?.length
              ? job.invoice.invoiceItems
              : job.items || [];

          const payment = getPayment(job);

          const paid = String(payment).toUpperCase() === "PAID";

          const customer =
            job.client?.company || job.client?.name || "Unknown customer";

          return (
            <article
              key={job.id}
              className={`rounded-xl border bg-white overflow-hidden hover:border-blue-300 hover:shadow-sm transition ${
                view === "list" ? "flex flex-col md:flex-row" : "flex flex-col"
              }`}
            >
              {/* IMAGE */}

              <div
                className={`relative bg-gray-100 flex items-center justify-center shrink-0 ${
                  view === "grid"
                    ? "h-52 w-full"
                    : "w-full h-44 md:w-48 md:h-auto md:min-h-[180px] md:border-r"
                }`}
              >
                {image ? (
                  <button
                    type="button"
                    aria-label="Enlarge job preview"
                    onClick={() => setPreview(image)}
                    className="group relative w-full h-full min-h-[160px]"
                  >
                    <img
                      src={image.url}
                      alt={image.name || "Job preview"}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-contain p-2"
                    />

                    <span className="absolute bottom-2 right-2 bg-white/90 rounded-lg p-2 shadow">
                      <ZoomIn size={16} />
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-gray-400">
                    <ImageIcon size={28} />

                    <span className="text-xs">No Preview</span>
                  </div>
                )}
              </div>

              {/* JOB DETAILS */}

              <div className="flex-1 min-w-0 p-4 flex flex-col gap-3">
                {/* JOB NUMBER AND STATUS */}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(job)}
                    className="text-lg font-bold text-blue-600 hover:underline"
                  >
                    JOB #{job.jobNumber}
                  </button>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      STATUS[job.status] || "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {job.status}
                  </span>

                  {online && (
                    <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">
                      ONLINE
                    </span>
                  )}

                  {job.archived && (
                    <span className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-600">
                      Archived
                    </span>
                  )}
                </div>

                {/* CUSTOMER */}

                <div>
                  <h3 className="font-semibold text-gray-900">{customer}</h3>

                  {job.client?.name && job.client.name !== customer && (
                    <p className="text-sm text-gray-500">{job.client.name}</p>
                  )}
                </div>

                {/* ORDER AND DATES */}

                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
                  {online ? (
                    <Link
                      href={`/website-orders/${job.websiteOrderId}`}
                      className="flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      <FileText size={15} />
                      Website Order #{formatOrderNumber(job.websiteOrderId)}
                    </Link>
                  ) : job.invoice ? (
                    <Link
                      href={`/invoices/${job.invoice.id}`}
                      className="flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      <FileText size={15} />
                      Invoice #{job.invoice.invoiceNumber}
                    </Link>
                  ) : (
                    <span>No invoice</span>
                  )}

                  <span className="flex items-center gap-1">
                    <Calendar size={15} />
                    Created: {formatDate(job.createdAt)}
                  </span>

                  {job.dueDate && <span>Due: {formatDate(job.dueDate)}</span>}

                  {job.deliveredAt && (
                    <span>Delivered: {formatDate(job.deliveredAt)}</span>
                  )}
                </div>

                {/* PRODUCTS */}

                <div className="rounded-lg bg-gray-50 px-3 py-2 space-y-1">
                  {items.length ? (
                    items.map((item, index) => (
                      <div
                        key={item.id || index}
                        className="flex justify-between gap-3 text-sm"
                      >
                        <span className="text-gray-800">
                          {item.name || "Product"}
                        </span>

                        <span className="shrink-0 text-gray-500">
                          Qty: {item.qty ?? "-"}
                        </span>
                      </div>
                    ))
                  ) : (
                    <span className="text-xs text-gray-400">
                      No products listed
                    </span>
                  )}
                </div>

                {/* PAYMENT AND FULFILLMENT */}

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {job.fulfillmentMethod === "pickup" ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-green-50 text-green-700 px-2 py-1">
                      <Store size={14} />
                      Local Pickup
                    </span>
                  ) : job.fulfillmentMethod === "shipping" ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 text-blue-700 px-2 py-1">
                      <Truck size={14} />
                      Shipping
                    </span>
                  ) : (
                    <span className="text-gray-400">
                      Fulfillment not selected
                    </span>
                  )}

                  <span
                    className={`rounded-md px-2 py-1 font-medium ${
                      paid
                        ? "bg-green-50 text-green-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    Payment: {payment}
                  </span>

                  <span className="font-semibold text-gray-800">
                    Total: {getTotal(job)}
                  </span>
                </div>

                {/* ACTIONS */}

                <div className="mt-auto pt-3 border-t flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpen(job)}
                    className="flex items-center gap-1 text-sm text-gray-600 hover:text-blue-600"
                  >
                    <Paperclip size={15} />
                    {files.length} Files
                  </button>

                  <div className="flex items-center gap-3">
                    {online ? (
                      <Link
                        href={`/website-orders/${job.websiteOrderId}`}
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        View Order
                      </Link>
                    ) : (
                      job.invoice && (
                        <Link
                          href={`/invoices/${job.invoice.id}`}
                          className="text-sm font-medium text-blue-600 hover:underline"
                        >
                          View Invoice
                        </Link>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => onOpen(job)}
                      className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      View Job
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* IMAGE LIGHTBOX */}

      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-8"
        >
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => setPreview(null)}
            className="absolute top-5 right-5 rounded-full bg-white/10 p-3 text-white hover:bg-white/20"
          >
            <X size={24} />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-3"
          >
            <img
              src={preview.url}
              alt={preview.name || "Job preview"}
              className="max-h-[80vh] max-w-[90vw] object-contain"
            />

            <p className="text-sm text-white">{preview.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}
