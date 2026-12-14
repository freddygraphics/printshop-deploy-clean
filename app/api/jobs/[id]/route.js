export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET JOB DETAILS
export async function GET(req, { params }) {
  const { id } = await params;
  const jobId = Number(id);

  if (!Number.isInteger(jobId) || jobId <= 0) {
    return NextResponse.json({ error: "Invalid job id" }, { status: 400 });
  }

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      client: true,
      invoice: {
        include: {
          invoiceItems: true,
        },
      },
      websiteOrder: true,
      items: true,
      files: true,
    },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  return NextResponse.json(job);
}

// UPDATE JOB
export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const jobId = Number(id);
    const body = await req.json();

    if (!Number.isInteger(jobId) || jobId <= 0) {
      return NextResponse.json({ error: "Invalid job id" }, { status: 400 });
    }

    const currentJob = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!currentJob) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (currentJob.archived) {
  return NextResponse.json(
    { error: "This job is archived." },
    { status: 409 },
  );
}

if (
  currentJob.websiteOrderId &&
  body.status !== undefined
) {
  return NextResponse.json(
    { error: "Use the production status workflow." },
    { status: 409 },
  );
}

if (
  currentJob.websiteOrderId &&
  body.fulfillmentMethod !== undefined &&
  body.fulfillmentMethod !== currentJob.fulfillmentMethod
) {
  return NextResponse.json(
    { error: "Website fulfillment method cannot be changed." },
    { status: 409 },
  );
}

const data = {};

    // UPDATE STATUS
    if (typeof body.status === "string") {
      data.status = body.status;
    }

    // UPDATE DESCRIPTION
    if (typeof body.description === "string") {
      data.description = body.description;
    }

    // UPDATE FULFILLMENT METHOD
    if (body.fulfillmentMethod !== undefined) {
      const method = body.fulfillmentMethod;

      if (!["pickup", "shipping"].includes(method)) {
        return NextResponse.json(
          { error: "Invalid fulfillment method." },
          { status: 400 },
        );
      }

      if (method !== currentJob.fulfillmentMethod) {
        const fulfillmentLocked =
          currentJob.pickupConfirmedAt ||
          currentJob.readyNotifiedAt ||
          currentJob.shippingNotifiedAt ||
          currentJob.pickedUpAt ||
          currentJob.deliveredAt ||
          currentJob.trackingNumber ||
          currentJob.trackingNumbers?.length ||
          ["Delivered", "Cancelled"].includes(currentJob.status);

        if (fulfillmentLocked) {
          return NextResponse.json(
            {
              error: "Fulfillment method cannot be changed after confirmation.",
            },
            { status: 409 },
          );
        }
      }

      data.fulfillmentMethod = method;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 },
      );
    }

    const job = await prisma.job.update({
      where: { id: jobId },
      data,
    });

    return NextResponse.json(job);
  } catch (error) {
    console.error("UPDATE JOB ERROR:", error);

    return NextResponse.json(
      { error: "Unable to update job." },
      { status: 500 },
    );
  }
}
// REMOVE WEBSITE JOB FROM PRODUCTION BOARD
export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    const jobId = Number(id);

    if (!Number.isSafeInteger(jobId) || jobId <= 0) {
      return NextResponse.json({ error: "Invalid job id." }, { status: 400 });
    }

    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }

    if (!job.websiteOrderId) {
      return NextResponse.json(
        { error: "Only website jobs can be removed." },
        { status: 400 },
      );
    }

    if (job.archived) {
      return NextResponse.json({ success: true });
    }

    await prisma.job.update({
      where: { id: jobId },
      data: {
        archived: true,
        archivedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Job removed from Production Board.",
    });
  } catch (error) {
    console.error("REMOVE JOB ERROR:", error);

    return NextResponse.json(
      { error: "Unable to remove job." },
      { status: 500 },
    );
  }
}
