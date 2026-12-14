import { NextResponse } from "next/server";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json([]);
  }

  const numericQuery = /^\d+$/.test(q);
  const websiteMatch = q.match(/^#?FG-?(\d+)$/i);

  const filters = [
    {
      client: {
        name: {
          contains: q,
          mode: "insensitive",
        },
      },
    },
    {
      client: {
        company: {
          contains: q,
          mode: "insensitive",
        },
      },
    },
    {
      items: {
        some: {
          name: {
            contains: q,
            mode: "insensitive",
          },
        },
      },
    },
  ];

  if (numericQuery) {
    filters.push(
      { jobNumber: Number(q) },
      {
        invoice: {
          invoiceNumber: Number(q),
        },
      },
    );
  }

  if (websiteMatch) {
    filters.push({
      websiteOrderId: Number(websiteMatch[1]),
    });
  }

  const jobs = await prisma.job.findMany({
    where: {
      OR: filters,
    },
    include: {
      client: true,
      invoice: {
        include: {
          invoiceItems: true,
        },
      },
      websiteOrder: {
        select: {
          workflow: true,
          customFields: true,
        },
      },
      items: true,
      files: true,
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 50,
  });

  return NextResponse.json(jobs);
}
