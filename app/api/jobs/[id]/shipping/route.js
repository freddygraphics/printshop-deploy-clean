import { NextResponse } from "next/server";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(req, context) {
  try {
    const { id } = await context.params;
    const jobId = Number(id);

    const job = await prisma.job.findUnique({
      where: {
        id: jobId,
      },
      include: {
        websiteOrder: true,
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            balance: true,
            paymentStatus: true,
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.archived) {
      return NextResponse.json(
        { error: "This job is archived." },
        { status: 409 },
      );
    }

    if (job.status === "Delivered") {
      return NextResponse.json(job);
    }

    if (job.status !== "Ready") {
      return NextResponse.json(
        { error: "Job must be Ready." },
        { status: 400 },
      );
    }

    if (job.fulfillmentMethod !== "shipping") {
      return NextResponse.json(
        { error: "Invalid fulfillment method." },
        { status: 400 },
      );
    }

    // VALIDAR TRACKING NUMBERS

    const hasTracking =
      job.trackingNumbers?.some((number) => number.trim()) ||
      Boolean(job.trackingNumber?.trim());

    if (!hasTracking) {
      return NextResponse.json(
        { error: "Tracking number is required." },
        { status: 400 },
      );
    }

    // VALIDAR PAGOS PENDIENTES

    if (job.invoice && Number(job.invoice.balance) > 0.01) {
      return NextResponse.json(
        {
          error: "PAYMENT_REQUIRED",
          message: "Invoice has an outstanding balance.",
          invoiceId: job.invoice.id,
          invoiceNumber: job.invoice.invoiceNumber,
          balance: Number(job.invoice.balance),
        },
        { status: 400 },
      );
    }

    // COMPLETAR JOB

    if (
      job.websiteOrderId &&
      (job.websiteOrder?.workflow?.paymentStatus !== "PAID" ||
        job.websiteOrder?.customFields?.squarePayment?.status !== "COMPLETED")
    ) {
      return NextResponse.json(
        { error: "Website order payment is not confirmed." },
        { status: 400 },
      );
    }

    const now = new Date();

    const updatedJob = await prisma.$transaction(async (tx) => {
      const completedJob = await tx.job.update({
        where: {
          id: jobId,
        },
        data: {
          status: "Delivered",
          deliveredAt: now,
        },
      });

      if (completedJob.websiteOrderId) {
        const websiteOrder = await tx.order.findUnique({
          where: {
            id: completedJob.websiteOrderId,
          },
        });

        if (!websiteOrder) {
          throw new Error("Website order not found.");
        }

        const customFields = websiteOrder.customFields || {};

        await tx.order.update({
          where: {
            id: completedJob.websiteOrderId,
          },
          data: {
            status: "Shipped",

            customFields: {
              ...customFields,

              shipping: {
                ...(customFields.shipping || {}),
                trackingNumber: completedJob.trackingNumber,
                trackingNumbers: completedJob.trackingNumbers,
                shippingPackages: completedJob.shippingPackages,
                shippedAt: now.toISOString(),
              },
            },
          },
        });
      }

      return completedJob;
    });

    return NextResponse.json(updatedJob);
  } catch (error) {
    console.error("COMPLETE SHIPPING ERROR:", error);

    return NextResponse.json(
      { error: "Failed to complete shipping." },
      { status: 500 },
    );
  }
}
