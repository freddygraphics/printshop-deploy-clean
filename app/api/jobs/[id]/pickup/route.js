import { NextResponse } from "next/server";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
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

    // ðŸš« No permitir Pickup si el Invoice tiene saldo pendiente
    // ðŸš« No permitir Pickup si el Invoice tiene saldo pendiente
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

    if (job.pickedUpAt) {
      return NextResponse.json(
        { error: "Job already picked up" },
        { status: 400 },
      );
    }

    if (job.websiteOrderId) {
      if (
        job.status !== "Ready" ||
        job.fulfillmentMethod !== "pickup" ||
        !job.pickupConfirmedAt
      ) {
        return NextResponse.json(
          { error: "Pickup must be confirmed and Ready." },
          { status: 400 },
        );
      }

      if (
        job.websiteOrder?.workflow?.paymentStatus !== "PAID" ||
        job.websiteOrder?.customFields?.squarePayment?.status !== "COMPLETED"
      ) {
        return NextResponse.json(
          { error: "Website order payment is not confirmed." },
          { status: 400 },
        );
      }
    }

    const now = new Date();

    const updatedJob = await prisma.$transaction(async (tx) => {
      const completedJob = await tx.job.update({
        where: { id: jobId },
        data: {
          pickedUpAt: now,
          status: "Delivered",
          deliveredAt: now,
        },
      });

      if (completedJob.websiteOrderId) {
        await tx.order.update({
          where: {
            id: completedJob.websiteOrderId,
          },
          data: {
            status: "Completed",
            completedAt: now,
          },
        });
      }

      return completedJob;
    });
  } catch (err) {
    console.error("âŒ PICKUP ERROR:", err);

    return NextResponse.json(
      { error: "Failed to mark pickup" },
      { status: 500 },
    );
  }
}
