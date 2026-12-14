export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import prisma from "@/lib/db";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const invoiceId = Number(id);

    if (!Number.isSafeInteger(invoiceId) || invoiceId <= 0) {
      return NextResponse.json(
        { error: "Invalid invoice id" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(740002)
      `;

      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: { invoiceItems: true },
      });

      if (!invoice) {
        return { error: "Invoice not found", status: 404 };
      }

      const existingJob = await tx.job.findUnique({
        where: { invoiceId },
      });

      if (existingJob) {
        return { error: "Job already exists", status: 400 };
      }

      const lastJob = await tx.job.findFirst({
        orderBy: { jobNumber: "desc" },
        select: { jobNumber: true },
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

      const job = await tx.job.create({
        data: {
          jobNumber,
          clientId: invoice.clientId,
          invoiceId: invoice.id,
          status: "Pending",
          position: 0,
          pickupToken: randomUUID(),

          items: {
            create: invoice.invoiceItems.map((item) => ({
              name: item.name,
              qty: item.qty,
              unitPrice: item.unitPrice,
              total: item.total,
            })),
          },
        },

        include: {
          items: true,
        },
      });

      return { job };
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }

    return NextResponse.json(result.job);
  } catch (error) {
    console.error("CREATE JOB ERROR:", error);

    return NextResponse.json(
      { error: "Failed to create job" },
      { status: 500 },
    );
  }
}
