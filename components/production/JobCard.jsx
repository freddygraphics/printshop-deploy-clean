"use client";

import Link from "next/link";
import { Calendar, User2, Store, Truck } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { formatOrderNumber } from "@/lib/order-number";
const STATUS_ACCENT = {
  Pending: "border-t-gray-300",
  Design: "border-t-blue-500",
  Proofing: "border-t-purple-500",
  Approved: "border-t-teal-500",
  Production: "border-t-amber-500",
  Ready: "border-t-emerald-500",
};

function formatDue(dueDateISO) {
  if (!dueDateISO) return "—";

  return new Date(dueDateISO).toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
  });
}
export default function JobCard({ job, onOpen, isOverlay = false }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: job.id });
  const isWebsiteOrder = Boolean(job.websiteOrderId);

  const items = isWebsiteOrder
    ? job.items || []
    : job.invoice?.invoiceItems || [];
  const imageFile =
    job.files?.find((f) => f.isDefault) ||
    job.files?.find((f) => f.type?.startsWith("image/"));

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 180ms ease",
  };

  return (
    <div
      ref={isOverlay ? null : setNodeRef}
      style={isOverlay ? undefined : style}
      onClick={() => {
        if (!isDragging && !isOverlay) onOpen(job);
      }}
      className={[
        "bg-white border shadow-md select-none border-t-4 w-full overflow-hidden",
        STATUS_ACCENT[job.status],
        isDragging && !isOverlay ? "opacity-60" : "",
      ].join(" ")}
      {...(!isOverlay ? attributes : {})}
      {...(!isOverlay ? listeners : {})}
    >
      {/* IMAGE — FULL PREVIEW */}
      {imageFile && (
        <div className="w-full h-[160px] bg-gray-50 flex items-center justify-center overflow-hidden">
          <img
            src={imageFile.url}
            alt="Job preview"
            className="w-full h-full object-contain object-center"
          />
        </div>
      )}

      {/* CONTENT */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            {/* ORDER NUMBER */}
            <div className="flex items-center flex-wrap gap-2">
              <div className="text-xl font-semibold text-blue-600">
                Order #{job.jobNumber}
              </div>

              {isWebsiteOrder && (
                <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-1 text-xs font-semibold text-indigo-700">
                  ONLINE
                </span>
              )}
            </div>

            <div className="text-sm text-gray-900 mt-2">
              {isWebsiteOrder ? (
                <Link
                  href={`/website-orders/${job.websiteOrderId}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="font-medium text-blue-600 hover:underline"
                >
                  Website Order #{formatOrderNumber(job.websiteOrderId)}
                </Link>
              ) : job.invoice ? (
                <Link
                  href={`/invoices/${job.invoice.id}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="text-sm text-gray-900"
                >
                  Invoice #{job.invoice.invoiceNumber}
                </Link>
              ) : (
                <div className="text-sm text-gray-400 italic">No invoice</div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-2 text-l font-medium text-gray-900">
          {job.client?.company || "No client"}
        </div>

        <div className=" text-sm text-gray-900">
          {job.client?.name || "No client"}
        </div>

        {isWebsiteOrder && items.length > 0 && (
          <div className="mt-3 border-t pt-3 space-y-1">
            {items.map((item, index) => (
              <div
                key={item.id || index}
                className="flex items-start justify-between gap-2 text-sm"
              >
                <span className="font-medium text-gray-800">{item.name}</span>

                <span className="shrink-0 text-gray-500">Qty: {item.qty}</span>
              </div>
            ))}
          </div>
        )}
        {/* FULFILLMENT METHOD */}
        <div className="mt-3 flex items-center">
          {job.fulfillmentMethod === "pickup" ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-green-50 border border-green-200 px-2 py-1 text-xs font-medium text-green-700">
              <Store className="w-3.5 h-3.5" />
              Local Pickup
            </span>
          ) : job.fulfillmentMethod === "shipping" ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2 py-1 text-xs font-medium text-blue-700">
              <Truck className="w-3.5 h-3.5" />
              Shipping
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-500">
              Not Selected
            </span>
          )}
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-gray-600">
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Due {formatDue(job.dueDate)}
          </span>
          <span className="flex items-center gap-1">
            <User2 className="w-3.5 h-3.5" />
            {job.assignedTo || "Unassigned"}
          </span>
        </div>
      </div>
    </div>
  );
}
