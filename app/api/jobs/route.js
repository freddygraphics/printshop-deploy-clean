export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import crypto from "crypto";

// ============================
// GET â€” LIST JOBS (Production Board)
// ============================
export async function GET() {
  try {
    // ============================
    // AUTO ARCHIVE OLD DELIVERED JOBS
    // ============================

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    await prisma.job.updateMany({
      where: {
        status: "Delivered",
        archived: false,

        OR: [
          {
            pickedUpAt: {
              not: null,
              lt: sevenDaysAgo,
            },
          },
          {
            fulfillmentMethod: "shipping",
            deliveredAt: {
              not: null,
              lt: sevenDaysAgo,
            },
          },
        ],
      },

      data: {
        archived: true,
        archivedAt: new Date(),
      },
    });

    // ============================
    // LOAD ACTIVE JOBS
    // ============================
    const deliveredCount = await prisma.job.count({
      where: {
        status: "Delivered",
        archived: false,
      },
    });

    console.log("Delivered visibles:", deliveredCount);
    const jobs = await prisma.job.findMany({
      where: {
        archived: false,

        status: {
          notIn: ["Cancelled", "Delivered"],
        },

        pickedUpAt: null,
      },

      orderBy: [{ status: "asc" }, { createdAt: "desc" }],

      select: {
        id: true,
        jobNumber: true,
        status: true,
        position: true,
        description: true,
        createdAt: true,
        dueDate: true,
        invoiceId: true,
        websiteOrderId: true,

        items: {
          select: {
            id: true,
            name: true,
            qty: true,
            unitPrice: true,
            total: true,
          },
        },

        pickupToken: true,
        pickedUpAt: true,

        fulfillmentMethod: true,
        trackingNumber: true,
        trackingNumbers: true,
        shippingPackages: true,
        readyNotifiedAt: true,
        pickupConfirmedAt: true,
        shippingNotifiedAt: true,

        client: {
          select: {
            id: true,
            name: true,
            company: true,
            email: true,
            phone: true,
          },
        },

        files: {
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
            name: true,
            url: true,
            type: true,
            isDefault: true,
          },
        },

        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceItems: {
              select: {
                name: true,
                qty: true,
              },
            },
          },
        },
      },
    });
    console.log(
      "Estados devueltos:",
      jobs.map((j) => ({
        job: j.jobNumber,
        status: j.status,
      })),
    );
    return NextResponse.json(jobs);
  } catch (error) {
    console.error("❌ GET JOBS ERROR:", error);

    return NextResponse.json(
      { error: "Failed to fetch jobs" },
      { status: 500 },
    );
  }
}
// ============================
// POST â€” CREATE JOB FROM INVOICE
// ============================
export async function POST(req) {
  try {
    const { invoiceId } = await req.json();

    if (!invoiceId) {
      return NextResponse.json(
        { error: "invoiceId is required" },
        { status: 400 },
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const existingJob = await prisma.job.findUnique({
      where: { invoiceId },
    });

    if (existingJob) {
      return NextResponse.json(
        { error: "Job already exists for this invoice" },
        { status: 409 },
      );
    }

    const job = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
    SELECT pg_advisory_xact_lock(740002)
  `;

      const lastJob = await tx.job.findFirst({
        orderBy: {
          jobNumber: "desc",
        },
      });

      const counter = await tx.counter.findUnique({
        where: { name: "jobNumber" },
      });

      const jobNumber =
        Math.max(lastJob?.jobNumber ?? 0, counter?.value ?? 0) + 1;

      await tx.counter.upsert({
        where: { name: "jobNumber" },
        update: { value: jobNumber },
        create: {
          name: "jobNumber",
          value: jobNumber,
        },
      });

      return tx.job.create({
        data: {
          jobNumber,
          invoiceId,
          clientId: invoice.clientId,
          status: "Pending",
          position: 0,
          pickupToken: crypto.randomUUID(),
        },
      });
    });

    return NextResponse.json(job, { status: 201 });
  } catch (error) {
    console.error("âŒ CREATE JOB ERROR:", error);
    return NextResponse.json(
      { error: "Failed to create job" },
      { status: 500 },
    );
  }
}
