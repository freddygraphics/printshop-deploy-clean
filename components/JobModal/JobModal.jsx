"use client";

import { useEffect, useState, useRef } from "react";
import { X, Pencil, Store, Truck, CheckCircle2, Trash2 } from "lucide-react";

import JobTabs from "./JobTabs";
import Link from "next/link";
import JobDescriptionEditor from "./JobDescriptionEditor";
import JobFileUpload from "@/components/JobFileUpload";
import JobAttachments from "./JobAttachments";

import CreateCustomerModal from "@/components/customers/CreateCustomerModal";
import ConfirmPickupDialog from "@/components/dialogs/ConfirmPickupDialog";
import PaymentRequiredDialog from "@/components/dialogs/PaymentRequiredDialog";
const STATUS_STYLE = {
  Pending: "bg-gray-100 text-gray-700",
  Design: "bg-blue-100 text-blue-700",
  Proofing: "bg-purple-100 text-purple-700",
  Approved: "bg-teal-100 text-teal-700",
  Production: "bg-amber-100 text-amber-700",
  Ready: "bg-emerald-100 text-emerald-700",
  Delivered: "bg-slate-200 text-slate-700",
  Cancelled: "bg-red-100 text-red-700",
};
function getShippingPackages(job) {
  if (Array.isArray(job?.shippingPackages) && job.shippingPackages.length) {
    return job.shippingPackages;
  }

  const numbers = job?.trackingNumbers?.length
    ? job.trackingNumbers
    : [job?.trackingNumber || ""];

  return numbers.map((number) => ({
    carrier: /^1Z/i.test(number) ? "UPS" : "",
    trackingNumber: number,
  }));
}
export default function JobModal({ job, onClose }) {
  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [removingJob, setRemovingJob] = useState(false);
  const [currentCustomer, setCurrentCustomer] = useState(job?.client || null);
  const [showCustomerInfo, setShowCustomerInfo] = useState(false);
  const [files, setFiles] = useState([]);
  const [showConfirmPickup, setShowConfirmPickup] = useState(false);
  const [fulfillmentMethod, setFulfillmentMethod] = useState(
    job?.fulfillmentMethod || "",
  );

  const [shippingPackages, setShippingPackages] = useState(() =>
    getShippingPackages(job),
  );

  const [sendNotification, setSendNotification] = useState(true);
  const [sendPickupNotification, setSendPickupNotification] = useState(
    Boolean(job?.client?.email) && !job?.readyNotifiedAt,
  );

  const [pickupSaved, setPickupSaved] = useState(
    job?.fulfillmentMethod === "pickup" &&
      Boolean(job?.pickupConfirmedAt || job?.readyNotifiedAt),
  );

  const [pickupNotified, setPickupNotified] = useState(
    Boolean(job?.readyNotifiedAt),
  );
  const [shippingSaved, setShippingSaved] = useState(
    job?.fulfillmentMethod === "shipping" &&
      Boolean(job?.trackingNumbers?.length || job?.trackingNumber),
  );

  const [completingShipping, setCompletingShipping] = useState(false);

  const [shippingNotified, setShippingNotified] = useState(
    Boolean(job?.shippingNotifiedAt),
  );

  const [sendingNotification, setSendingNotification] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState("");

  const [paymentDialog, setPaymentDialog] = useState({
    open: false,
    invoiceId: null,
    invoiceNumber: null,
    balance: 0,
  });
  async function approveProof() {
    try {
      const res = await fetch(`/api/jobs/${job.id}/status`, {
        method: "PUT", // 👈 IMPORTANTE
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Approved" }),
      });

      if (!res.ok) throw new Error("Failed to update status");

      onClose(); // refresca board
    } catch (err) {
      console.error("❌ Approve proof failed:", err);
    }
  }

  const sortedFiles = [...files].sort((a, b) =>
    a.isDefault === b.isDefault ? 0 : a.isDefault ? -1 : 1,
  );
  const isWebsiteOrder = Boolean(job?.websiteOrderId);

  const items = isWebsiteOrder
    ? job.items || []
    : job.invoice?.invoiceItems || [];
  const [activeTab, setActiveTab] = useState("details");
  const [description, setDescription] = useState("");
  const saveTimeout = useRef(null);
  const lastSaved = useRef("");
  useEffect(() => {
    const initial = job?.description || "";
    setDescription(initial);
    lastSaved.current = initial;
  }, [job]);
  useEffect(() => {
    setCurrentCustomer(job?.client || null);
  }, [job]);
  useEffect(() => {
    setFiles(job?.files || []);
  }, [job]);

  useEffect(() => {
    setFulfillmentMethod(job?.fulfillmentMethod || "");

    setShippingPackages(getShippingPackages(job));

    setShippingNotified(Boolean(job?.shippingNotifiedAt));
    setShippingSaved(
      job?.fulfillmentMethod === "shipping" &&
        Boolean(job?.trackingNumbers?.length || job?.trackingNumber),
    );
    setSendNotification(!job?.shippingNotifiedAt);
    setSendPickupNotification(
      Boolean(job?.client?.email) && !job?.readyNotifiedAt,
    );

    setPickupSaved(
      job?.fulfillmentMethod === "pickup" &&
        Boolean(job?.pickupConfirmedAt || job?.readyNotifiedAt),
    );

    setPickupNotified(Boolean(job?.readyNotifiedAt));
    setNotificationMessage("");
  }, [job]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => (document.body.style.overflow = "auto");
  }, []);

  if (!job) return null;
  async function removeJob() {
    if (removingJob || !isWebsiteOrder) return;

    const confirmed = window.confirm(
      "Remove this job from the Production Board?\n\n" +
        "The website order, payment and files will be preserved.",
    );

    if (!confirmed) return;

    try {
      setRemovingJob(true);

      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to remove job.");
      }

      onClose();
    } catch (error) {
      alert(error.message || "Unable to remove job.");
    } finally {
      setRemovingJob(false);
    }
  }
  function handleDescriptionChange(value) {
    setDescription(value);

    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }

    saveTimeout.current = setTimeout(async () => {
      if (!job?.id) return;
      if (value === lastSaved.current) return;

      await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: value }),
      });

      lastSaved.current = value;
    }, 1200); // ⏱ debounce PRO
  }
  const previewFile =
    sortedFiles.find((f) => f.isDefault) || sortedFiles[0] || null;
  async function completePickup() {
    setShowConfirmPickup(false);

    const pickupRes = await fetch(`/api/jobs/${job.id}/pickup`, {
      method: "PATCH",
    });

    const pickupData = await pickupRes.json();

    if (!pickupRes.ok) {
      if (pickupData.error === "PAYMENT_REQUIRED") {
        setPaymentDialog({
          open: true,
          invoiceId: pickupData.invoiceId,
          invoiceNumber: pickupData.invoiceNumber,
          balance: pickupData.balance,
        });
        return;
      }

      alert(pickupData.error || "Unable to complete pickup.");
      return;
    }

    onClose();
  }
  async function completeShipping() {
    if (completingShipping) return;

    try {
      setCompletingShipping(true);

      const res = await fetch(`/api/jobs/${job.id}/shipping`, {
        method: "PATCH",
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "PAYMENT_REQUIRED") {
          setPaymentDialog({
            open: true,
            invoiceId: data.invoiceId,
            invoiceNumber: data.invoiceNumber,
            balance: data.balance,
          });

          return;
        }

        throw new Error(data.error || "Unable to complete job.");
      }

      onClose();
    } catch (error) {
      console.error("COMPLETE SHIPPING ERROR:", error);

      setNotificationMessage(error.message || "Unable to complete job.");
    } finally {
      setCompletingShipping(false);
    }
  }
  async function selectFulfillmentMethod(method) {
    if (sendingNotification) return;
    if (!["pickup", "shipping"].includes(method)) return;
    if (method === fulfillmentMethod) return;
    if (pickupSaved || shippingSaved || pickupNotified || shippingNotified)
      return;

    setSendingNotification(true);
    setNotificationMessage("");

    try {
      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fulfillmentMethod: method,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to save fulfillment method.");
      }

      setFulfillmentMethod(method);
      setPickupSaved(false);
      setShippingSaved(false);

      setSendPickupNotification(
        Boolean(currentCustomer?.email) && !pickupNotified,
      );
    } catch (error) {
      setNotificationMessage(
        error.message || "Unable to save fulfillment method.",
      );
    } finally {
      setSendingNotification(false);
    }
  }

  async function savePickup() {
    if (sendingNotification) return;

    try {
      setSendingNotification(true);
      setNotificationMessage("");

      const res = await fetch(`/api/jobs/${job.id}/notification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          method: "pickup",
          sendNotification: sendPickupNotification,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to save pickup.");
      }

      setPickupSaved(true);

      if (data.alreadySent || data.notificationSent) {
        setPickupNotified(true);
      }

      setSendPickupNotification(false);
    } catch (error) {
      setNotificationMessage(error.message || "Unable to save pickup.");
    } finally {
      setSendingNotification(false);
    }
  }

  async function sendShippingNotification() {
    const validPackages = shippingPackages
      .map((item) => ({
        carrier: item.carrier,
        trackingNumber: item.trackingNumber.trim(),
      }))
      .filter((item) => item.trackingNumber);

    if (!validPackages.length) {
      setNotificationMessage("Enter a tracking number.");
      return;
    }

    if (validPackages.some((item) => !item.carrier)) {
      setNotificationMessage("Select a shipping carrier for each package.");
      return;
    }

    try {
      setSendingNotification(true);
      setNotificationMessage("");
      console.log("SHIPPING PACKAGES STATE:", shippingPackages);
      console.log("PACKAGES TO SEND:", validPackages);
      const res = await fetch(`/api/jobs/${job.id}/notification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          method: "shipping",
          shippingPackages: validPackages,
          trackingNumbers: validPackages.map((item) => item.trackingNumber),
          sendNotification,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to save shipping.");
      }

      setShippingPackages(data.shippingPackages || validPackages);

      setShippingSaved(true);

      if (data.alreadySent) {
        setShippingNotified(true);
        setNotificationMessage(
          "Shipping saved. Notification was already sent.",
        );
      } else if (data.notificationSent) {
        setShippingNotified(true);
        setNotificationMessage("Shipping saved. Notification sent.");
      } else {
        setNotificationMessage("Shipping saved successfully.");
      }

      setSendNotification(false);
    } catch (error) {
      console.error("SHIPPING ERROR:", error);

      setNotificationMessage(error.message || "Unable to save shipping.");
    } finally {
      setSendingNotification(false);
    }
  }
  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
        <div className="w-full max-w-[1100px] bg-white rounded-xl shadow-xl overflow-hidden border">
          {/* HEADER */}
          <div className="px-6 py-4 border-b flex justify-between items-center">
            <div>
              <div className="text-xl text-gray-400 flex items-center gap-2">
                {isWebsiteOrder ? (
                  <Link
                    href={`/website-orders/${job.websiteOrderId}`}
                    className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-m hover:bg-blue-700 transition"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Website Order #FG{job.websiteOrderId}
                  </Link>
                ) : job.invoice ? (
                  <Link
                    href={`/invoices/${job.invoice.id}`}
                    className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-m hover:bg-blue-700 transition"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Invoice #{job.invoice.invoiceNumber}
                  </Link>
                ) : (
                  <span>Invoice —</span>
                )}
                <span className="text-gray-400">•</span>
                <span>ORDER #{job.jobNumber}</span>
              </div>

              <div className="flex items-center gap-3"></div>
            </div>

            <div className="flex items-center gap-4">
              {isWebsiteOrder && !job.archived && (
                <button
                  type="button"
                  onClick={removeJob}
                  disabled={
                    removingJob || sendingNotification || completingShipping
                  }
                  className="flex items-center gap-2 rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 size={16} />

                  {removingJob ? "Removing..." : "Remove Job"}
                </button>
              )}

              <button onClick={onClose}>
                <X className="w-5 h-5 text-gray-400 hover:text-gray-700" />
              </button>
            </div>
          </div>

          {/* BODY */}
          <div className="grid grid-cols-12 min-h-[520px]">
            {/* LEFT */}
            <div className="col-span-8 border-r">
              <div className="px-6 py-5">
                {/* CUSTOMER + COMPANY ALWAYS VISIBLE */}
                <button
                  type="button"
                  onClick={() => setShowCustomerInfo((prev) => !prev)}
                  className="w-full text-left"
                >
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <div className="text-sm text-gray-400">Customer</div>
                      <div className="font-medium text-gray-900">
                        {job.client?.name || "—"}
                      </div>
                    </div>

                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-sm text-gray-400">
                          Company name
                        </div>
                        <div className="font-medium text-gray-900">
                          {job.client?.company || "—"}
                        </div>
                      </div>

                      <span
                        className={`mt-2 text-gray-400 transition-transform ${
                          showCustomerInfo ? "rotate-180" : ""
                        }`}
                      >
                        ▼
                      </span>
                    </div>
                  </div>
                </button>

                {/* EXTRA CUSTOMER INFO */}
                {showCustomerInfo && (
                  <div className="mt-4 rounded-lg border bg-gray-50 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="text-sm font-medium text-gray-700">
                        Customer Information
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditCustomerOpen(true);
                        }}
                        className="rounded-md p-1.5 text-gray-400 hover:bg-white hover:text-blue-600"
                        title="Edit customer"
                      >
                        <Pencil size={16} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                      <div>
                        <div className="text-xs text-gray-400">Email</div>
                        <div className="text-sm font-medium text-gray-800">
                          {currentCustomer?.email || "—"}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs text-gray-400">Phone</div>
                        <div className="text-sm font-medium text-gray-800">
                          {currentCustomer?.phone || "—"}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TEAM + STATUS */}
                <div className="mt-5 grid grid-cols-2 gap-6">
                  <div>
                    <div className="text-sm text-gray-400">Team</div>
                    <div className="font-medium">
                      {job.assignedTo || "Unassigned"}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm text-gray-400">Status</div>
                    <div className="font-medium">{job.status}</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 px-6 pb-6">
                <div className="text-m font-semibold text-gray-700 mb-2">
                  Products
                </div>

                {items.length === 0 ? (
                  <div className="text-sm text-gray-500 italic">
                    No products in order
                  </div>
                ) : (
                  <div className="border rounded-lg divide-y bg-white">
                    {items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <div className="font-medium text-gray-900">
                          {item.name}
                        </div>

                        <div className="text-gray-600">Qty: {item.qty}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 px-6 pb-6">
                <h3 className="text-m font-semibold text-gray-700 mb-2">
                  Description
                </h3>

                <JobDescriptionEditor
                  value={description}
                  onChange={handleDescriptionChange}
                />
              </div>

              <div className="px-6 pb-6">
                <JobAttachments
                  jobId={job.id}
                  files={sortedFiles}
                  onDelete={(fileId) => {
                    setFiles((prev) => prev.filter((f) => f.id !== fileId));
                  }}
                  onUploaded={(newFiles) => {
                    setFiles(newFiles);
                  }}
                />
              </div>
            </div>

            {/* RIGHT */}
            <div className="col-span-4 bg-gray-50 p-6 flex flex-col gap-8">
              <div></div>

              <div className="px-6 py-5 grid grid-cols-1 gap-6">
                <div>
                  {previewFile ? (
                    <div className="w-full overflow-hidden ">
                      <img
                        src={previewFile.url}
                        alt="Proof preview"
                        className="w-full h-64 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-64 flex items-center justify-center rounded-xl text-gray-400 text-sm rounded-xl border">
                      No proof uploaded
                    </div>
                  )}
                  {job.status === "Proofing" && (
                    <button
                      onClick={approveProof}
                      className="mt-4 w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-xl transition"
                    >
                      Approve Proof
                    </button>
                  )}
                  {/* FULFILLMENT METHOD SELECTOR */}
                  <div className="mt-6 border-t pt-5">
                    <h3 className="mb-3 text-sm font-semibold text-gray-700">
                      Fulfillment Method
                    </h3>

                    <div className="space-y-2">
                      {[
                        {
                          value: "pickup",
                          label: "Local Pickup",
                          description: "Customer picks up the order",
                          Icon: Store,
                        },
                        {
                          value: "shipping",
                          label: "Shipping",
                          description: "Ship to the customer",
                          Icon: Truck,
                        },
                      ].map(({ value, label, description, Icon }) => {
                        const selected = fulfillmentMethod === value;

                        return (
                          <button
                            key={value}
                            type="button"
                            disabled={
                              sendingNotification ||
                              pickupSaved ||
                              shippingSaved ||
                              pickupNotified ||
                              shippingNotified ||
                              ["Delivered", "Cancelled"].includes(job.status)
                            }
                            onClick={() => selectFulfillmentMethod(value)}
                            className={`w-full flex items-center gap-3 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed ${
                              selected
                                ? "border-blue-500 bg-blue-50"
                                : "border-gray-200 bg-white hover:border-blue-300"
                            }`}
                          >
                            <Icon
                              className={`h-5 w-5 shrink-0 ${
                                selected ? "text-blue-600" : "text-gray-400"
                              }`}
                            />

                            <div className="flex-1">
                              <div className="text-sm font-medium text-gray-800">
                                {label}
                              </div>

                              <div className="mt-0.5 text-xs text-gray-500">
                                {description}
                              </div>
                            </div>

                            {selected && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {sendingNotification && job.status !== "Ready" ? (
                      <div className="mt-2 text-xs text-blue-600">
                        Saving...
                      </div>
                    ) : (
                      fulfillmentMethod && (
                        <div className="mt-2 flex items-center gap-1 text-xs text-green-600">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Saved automatically
                        </div>
                      )
                    )}

                    {job.status !== "Ready" && notificationMessage && (
                      <div className="mt-3 text-sm text-red-600">
                        {notificationMessage}
                      </div>
                    )}
                  </div>
                  {job.status === "Ready" && (
                    <div className="mt-6 border-t pt-6">
                      <div className="mb-4"></div>

                      {/* LOADING */}

                      {sendingNotification &&
                        fulfillmentMethod === "pickup" && (
                          <div className="mt-3 text-sm text-blue-600">
                            Processing pickup...
                          </div>
                        )}

                      {/* MESSAGE */}

                      {notificationMessage && (
                        <div
                          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
                            notificationMessage.toLowerCase().includes("sent")
                              ? "border-green-200 bg-green-50 text-green-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {notificationMessage}
                        </div>
                      )}

                      {/* ========================================= */}
                      {/* PICKUP */}
                      {/* ========================================= */}

                      {fulfillmentMethod === "pickup" && (
                        <div className="mt-6">
                          {!pickupSaved && (
                            <>
                              {!currentCustomer?.email?.trim() && (
                                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                                  Customer does not have an email address. You
                                  can continue without notification.
                                </div>
                              )}

                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={sendPickupNotification}
                                  disabled={
                                    sendingNotification ||
                                    pickupNotified ||
                                    !currentCustomer?.email?.trim()
                                  }
                                  onChange={(e) =>
                                    setSendPickupNotification(e.target.checked)
                                  }
                                  className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                                />

                                <span className="text-sm text-gray-700">
                                  Send Notification
                                </span>
                              </label>

                              <button
                                type="button"
                                onClick={savePickup}
                                disabled={sendingNotification}
                                className="mt-4 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
                              >
                                {sendingNotification
                                  ? "Processing..."
                                  : "Ready for Pickup"}
                              </button>
                            </>
                          )}

                          {pickupSaved && (
                            <>
                              <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-3 py-2">
                                <div className="text-sm font-medium text-green-700">
                                  Ready for Pickup
                                </div>

                                <div className="text-xs text-green-600 mt-1">
                                  {pickupNotified
                                    ? "✓ Pickup notification sent"
                                    : "Ready for pickup without notification"}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setShowConfirmPickup(true)}
                                className="w-full rounded-lg bg-green-600 py-2.5 text-sm font-medium text-white hover:bg-green-700 transition"
                              >
                                Complete Pickup
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {/* ========================================= */}
                      {/* SHIPPING */}
                      {/* ========================================= */}

                      {fulfillmentMethod === "shipping" && (
                        <div className="mt-6">
                          {shippingNotified && (
                            <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2">
                              <div className="text-sm font-medium text-green-700">
                                ✓ Shipping notification sent
                              </div>
                            </div>
                          )}

                          <div className="space-y-3">
                            {shippingPackages.map((item, index) => (
                              <div
                                key={index}
                                className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                              >
                                <div className="mb-3 flex items-center justify-between">
                                  <span className="text-sm font-semibold text-gray-700">
                                    Package {index + 1}
                                  </span>

                                  {shippingPackages.length > 1 &&
                                    !shippingSaved && (
                                      <button
                                        type="button"
                                        disabled={sendingNotification}
                                        onClick={() =>
                                          setShippingPackages((prev) =>
                                            prev.filter((_, i) => i !== index),
                                          )
                                        }
                                        className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                                      >
                                        <X size={16} />
                                      </button>
                                    )}
                                </div>

                                <label className="mb-1 block text-sm text-gray-700">
                                  Shipping Carrier
                                </label>

                                <select
                                  value={item.carrier}
                                  disabled={
                                    sendingNotification || shippingSaved
                                  }
                                  onChange={(e) =>
                                    setShippingPackages((prev) =>
                                      prev.map((pkg, i) =>
                                        i === index
                                          ? { ...pkg, carrier: e.target.value }
                                          : pkg,
                                      ),
                                    )
                                  }
                                  className="mb-3 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                                >
                                  <option value="">Select Carrier</option>
                                  <option value="UPS">UPS</option>
                                  <option value="USPS">USPS</option>
                                  <option value="FedEx">FedEx</option>
                                  <option value="DHL">DHL</option>
                                  <option value="Other">Other</option>
                                </select>

                                <label className="mb-1 block text-sm text-gray-700">
                                  Tracking Number
                                </label>

                                <input
                                  type="text"
                                  value={item.trackingNumber}
                                  disabled={
                                    sendingNotification || shippingSaved
                                  }
                                  onChange={(e) => {
                                    const value = e.target.value;

                                    setShippingPackages((prev) =>
                                      prev.map((pkg, i) =>
                                        i === index
                                          ? {
                                              ...pkg,
                                              trackingNumber: value,
                                              carrier:
                                                !pkg.carrier &&
                                                /^1Z/i.test(value)
                                                  ? "UPS"
                                                  : pkg.carrier,
                                            }
                                          : pkg,
                                      ),
                                    );
                                  }}
                                  placeholder="Enter tracking number"
                                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                />
                              </div>
                            ))}
                          </div>

                          {!shippingSaved && (
                            <button
                              type="button"
                              disabled={sendingNotification}
                              onClick={() =>
                                setShippingPackages((prev) => [
                                  ...prev,
                                  {
                                    carrier: "",
                                    trackingNumber: "",
                                  },
                                ])
                              }
                              className="mt-3 text-sm font-medium text-blue-600 hover:text-blue-800"
                            >
                              + Add Tracking Number
                            </button>
                          )}

                          <label className="mt-5 flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={sendNotification}
                              disabled={
                                sendingNotification ||
                                shippingNotified ||
                                shippingSaved
                              }
                              onChange={(e) =>
                                setSendNotification(e.target.checked)
                              }
                              className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                            />

                            <span className="text-sm text-gray-700">
                              Send Notification
                            </span>
                          </label>

                          {shippingSaved ? (
                            <button
                              type="button"
                              onClick={completeShipping}
                              disabled={completingShipping}
                              className="mt-4 w-full rounded-lg bg-green-600 py-2.5 text-sm font-medium text-white hover:bg-green-700 disabled:bg-gray-300"
                            >
                              {completingShipping
                                ? "Completing..."
                                : "Complete Job"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={sendShippingNotification}
                              disabled={
                                sendingNotification ||
                                !shippingPackages.some((item) =>
                                  item.trackingNumber.trim(),
                                )
                              }
                              className="mt-4 w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
                            >
                              {sendingNotification
                                ? "Processing..."
                                : "Shipping"}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ConfirmPickupDialog
        open={showConfirmPickup}
        onClose={() => setShowConfirmPickup(false)}
        onConfirm={completePickup}
        invoiceNumber={
          isWebsiteOrder
            ? `FG${job.websiteOrderId}`
            : job.invoice?.invoiceNumber
        }
      />
      <CreateCustomerModal
        open={editCustomerOpen}
        onClose={() => setEditCustomerOpen(false)}
        customer={currentCustomer}
        isEdit={true}
        onCreated={async () => {
          const res = await fetch(`/api/clients/${job.client.id}`, {
            cache: "no-store",
          });

          const data = await res.json();

          if (data?.client) {
            setCurrentCustomer(data.client);
          } else {
            setCurrentCustomer(data);
          }

          setEditCustomerOpen(false);
        }}
      />
      <PaymentRequiredDialog
        open={paymentDialog.open}
        onClose={() =>
          setPaymentDialog({
            ...paymentDialog,
            open: false,
          })
        }
        invoiceId={paymentDialog.invoiceId}
        invoiceNumber={paymentDialog.invoiceNumber}
        balance={paymentDialog.balance}
      />
    </>
  );
}
