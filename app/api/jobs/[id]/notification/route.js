export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import prisma from "@/lib/db";
import { sendEmail } from "@/lib/mailer";
import { formatOrderNumber } from "@/lib/order-number";
const SHIPPING_CARRIERS = ["UPS", "USPS", "FedEx", "DHL", "Other"];

function getTrackingUrl(carrier, trackingNumber) {
  const number = encodeURIComponent(trackingNumber);

  switch (carrier) {
    case "UPS":
      return `https://www.ups.com/track?tracknum=${number}`;

    case "USPS":
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${number}`;

    case "FedEx":
      return `https://www.fedex.com/fedextrack/?trknbr=${number}`;

    case "DHL":
      return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${number}`;

    default:
      return null;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
export async function POST(req, context) {
  try {
    const { id } = await context.params;
    const jobId = Number(id);

    const body = await req.json();
    console.log("SHIPPING BODY:", JSON.stringify(body, null, 2));
    const method = body?.method;

    const sendNotification = body?.sendNotification !== false;

    const rawPackages = Array.isArray(body?.shippingPackages)
      ? body.shippingPackages
      : (Array.isArray(body?.trackingNumbers)
          ? body.trackingNumbers
          : [body?.trackingNumber]
        ).map((number) => ({
          carrier: /^1Z/i.test(number || "") ? "UPS" : "Other",
          trackingNumber: number,
        }));

    const normalizedPackages = rawPackages
      .map((item) => ({
        carrier: String(item?.carrier || "").trim(),
        trackingNumber: String(item?.trackingNumber || "").trim(),
      }))
      .filter((item) => item.trackingNumber);

    if (
      method === "shipping" &&
      normalizedPackages.some(
        (item) => !SHIPPING_CARRIERS.includes(item.carrier),
      )
    ) {
      return NextResponse.json(
        { error: "Select a valid shipping carrier for each package." },
        { status: 400 },
      );
    }

    const shippingPackages = [
      ...new Map(
        normalizedPackages.map((item) => [
          `${item.carrier}:${item.trackingNumber}`,
          item,
        ]),
      ).values(),
    ];

    const trackingNumbers = shippingPackages.map((item) => item.trackingNumber);

    const trackingNumber = trackingNumbers[0] || "";
    console.log(
      "FINAL SHIPPING PACKAGES:",
      JSON.stringify(shippingPackages, null, 2),
    );
    // --------------------------------------------------
    // VALIDAR METHOD
    // --------------------------------------------------

    if (!["pickup", "shipping"].includes(method)) {
      return NextResponse.json(
        {
          error: "Invalid fulfillment method",
        },
        {
          status: 400,
        },
      );
    }

    // --------------------------------------------------
    // BUSCAR JOB
    // --------------------------------------------------

    const job = await prisma.job.findUnique({
      where: {
        id: jobId,
      },

      include: {
        client: true,
        websiteOrder: true,

        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json(
        {
          error: "Job not found",
        },
        {
          status: 404,
        },
      );
    }

    if (job.archived) {
      return NextResponse.json(
        { error: "This job is archived." },
        { status: 409 },
      );
    }


    // --------------------------------------------------
    // SOLO PERMITIR SI EL JOB ESTÃ READY
    // --------------------------------------------------

    if (job.status !== "Ready") {
      return NextResponse.json(
        {
          error: "Job must be Ready before sending notification.",
        },
        {
          status: 400,
        },
      );
    }
    if (
      job.websiteOrderId &&
      job.websiteOrder?.customFields?.fulfillment?.method !== method
    ) {
      return NextResponse.json(
        {
          error: "Fulfillment method must match the website order.",
        },
        { status: 400 },
      );
    }
    const customerEmail = (
      job.websiteOrder?.customFields?.customer?.email || job.client?.email
    )?.trim();

    if (
      !customerEmail &&
      sendNotification &&
      ((method === "pickup" && !job.readyNotifiedAt) ||
        (method === "shipping" && !job.shippingNotifiedAt))
    ) {
      return NextResponse.json(
        {
          error: "Customer does not have an email address.",
        },
        {
          status: 400,
        },
      );
    }

    const customerName =
      job.websiteOrder?.customFields?.customer?.fullName ||
      job.client?.name ||
      "Customer";

    const jobNumber = job.websiteOrderId
      ? formatOrderNumber(job.websiteOrderId)
      : job.jobNumber;

    // ==================================================
    // READY FOR PICKUP
    // ==================================================

    if (method === "pickup") {
      // Guardar sin enviar correo o evitar duplicados
      if (!sendNotification || job.readyNotifiedAt) {
        const updatedJob = await prisma.job.update({
          where: {
            id: jobId,
          },
          data: {
            fulfillmentMethod: "pickup",
            pickupConfirmedAt: new Date(),
            trackingNumber: null,
            trackingNumbers: [],
            shippingPackages: [],
          },
        });

        return NextResponse.json({
          success: true,
          alreadySent: Boolean(job.readyNotifiedAt),
          notificationSent: false,
          method: "pickup",
          message: job.readyNotifiedAt
            ? "Pickup notification was already sent."
            : "Pickup saved without notification.",
          job: updatedJob,
        });
      }

      const pickupAddress = "78 Fillmore St, 2nd Floor, Newark, NJ 07105";

      const mapsUrl =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(pickupAddress);

      // ------------------------------------------------
      // ENVIAR EMAIL PICKUP
      // ------------------------------------------------

      await sendEmail({
        to: customerEmail,

        subject: `Your Freddy Graphics Order #${jobNumber} is Ready for Pickup`,

        html: `
    <div
      style="
        font-family: Arial, Helvetica, sans-serif;
  width: 100%;
max-width: 900px;
margin: 0;
        color: #222222;
        background: #ffffff;
      "
    >
      <!-- HEADER -->
     

      <!-- CONTENT -->
<div style="padding: 8px;">
        <h1
          style="
            margin: 0 0 22px;
            color: #1D2959;
            font-size: 26px;
          "
        >
          Your Order is Ready!
        </h1>

 

        <p
          style="
            font-size: 16px;
            line-height: 1.7;
            margin: 0 0 24px;
          "
        >
          Great news! Your Freddy Graphics order
          <strong>#${jobNumber}</strong> is ready for pickup.
        </p>


        <!-- PICKUP LOCATION -->
        <div
          style="
            margin: 24px 0;
            padding: 16px;
            background: #f5f7fb;
            border: 1px solid #e5e7eb;
          "
        >
          <div
            style="
              color: #1D2959;
              font-size: 18px;
              font-weight: 700;
              margin-bottom: 12px;
            "
          >
            Pickup Location
          </div>

          <p
            style="
              margin: 0;
              font-size: 15px;
              line-height: 1.7;
            "
          >
            <strong>Freddy Graphics LLC</strong><br />
            78 Fillmore St, 2nd Floor<br />
            Newark, NJ 07105
          </p>
        </div>

        <!-- BUSINESS HOURS -->
        <div
          style="
            margin: 24px 0;
            padding: 16px;
            border: 1px solid #e5e7eb;
          "
        >
          <div
            style="
              color: #1D2959;
              font-size: 18px;
              font-weight: 700;
              margin-bottom: 16px;
            "
          >
            Pickup Hours
          </div>

          <table
            width="100%"
            cellpadding="0"
            cellspacing="0"
            style="
              font-size: 15px;
              line-height: 1.6;
              border-collapse: collapse;
            "
          >
            <tr>
              <td
                style="
                  padding: 8px 0;
                  font-weight: 700;
                "
              >
                Monday â€“ Friday
              </td>

              <td
                style="
                  padding: 8px 0;
                  text-align: right;
                "
              >
                9:30 AM â€“ 6:00 PM
              </td>
            </tr>

            <tr>
              <td style="padding: 4px 0;">
                Lunch Break
              </td>

              <td
                style="
                  padding: 4px 0;
                  text-align: right;
                "
              >
                12:00 PM â€“ 1:00 PM
              </td>
            </tr>

            <tr>
              <td
                style="
                  padding: 12px 0 8px;
                  font-weight: 700;
                "
              >
                Saturday
              </td>

              <td
                style="
                  padding: 12px 0 8px;
                  text-align: right;
                "
              >
                10:00 AM â€“ 5:00 PM
              </td>
            </tr>

            <tr>
              <td style="padding: 4px 0;">
                Lunch Break
              </td>

              <td
                style="
                  padding: 4px 0;
                  text-align: right;
                "
              >
                12:00 PM â€“ 1:00 PM
              </td>
            </tr>

            <tr>
              <td
                style="
                  padding: 12px 0 0;
                  font-weight: 700;
                "
              >
                Sunday
              </td>

              <td
                style="
                  padding: 12px 0 0;
                  text-align: right;
                "
              >
                Closed
              </td>
            </tr>
          </table>
        </div>

        <!-- DIRECTIONS -->
        <div style="margin: 28px 0;">
          <a
            href="${mapsUrl}"
            target="_blank"
            style="
              display: inline-block;
              padding: 14px 24px;
              background: #1D2959;
              color: #ffffff;
              text-decoration: none;
              font-size: 15px;
              font-weight: 700;
              border-radius: 5px;
            "
          >
            Get Directions
          </a>
        </div>

        <p
          style="
            margin-top: 28px;
            font-size: 15px;
            line-height: 1.7;
          "
        >
          Please have your order number
          <strong>#${jobNumber}</strong>
          available when you arrive.
        </p>

        <p
          style="
            margin-top: 22px;
            font-size: 15px;
            line-height: 1.7;
          "
        >
          Thank you for choosing Freddy Graphics!
        </p>

        <p
          style="
            margin-top: 22px;
            font-size: 15px;
          "
        >
          <strong>Freddy Graphics LLC</strong>
        </p>
      </div>

      <!-- FOOTER -->
      <div
        style="
          padding: 20px 32px;
          background: #f5f7fb;
          color: #777777;
          text-align: center;
          font-size: 12px;
          border-top: 1px solid #e5e7eb;
        "
      >
        Freddy Graphics LLC Â· Newark, New Jersey
      </div>
    </div>
  `,
      });
      // ------------------------------------------------
      // GUARDAR QUE ES PICKUP + EMAIL ENVIADO
      // ------------------------------------------------

      const updatedJob = await prisma.job.update({
        where: {
          id: jobId,
        },

        data: {
          fulfillmentMethod: "pickup",
          pickupConfirmedAt: new Date(),
          readyNotifiedAt: new Date(),
          trackingNumber: null,
          trackingNumbers: [],
          shippingPackages: [],
        },
      });

      console.log(`âœ… PICKUP notification sent for Job #${jobNumber}`);

      return NextResponse.json({
        success: true,
        alreadySent: false,
        notificationSent: true,
        method: "pickup",
        message: "Pickup notification sent.",
        job: updatedJob,
      });
    }

    // ==================================================
    // SHIPPING
    // ==================================================

    if (method === "shipping") {
      // ------------------------------------------------
      // VALIDAR TRACKING
      // ------------------------------------------------

      if (!trackingNumber) {
        return NextResponse.json(
          {
            error: "Tracking number is required.",
          },
          {
            status: 400,
          },
        );
      }

      // ------------------------------------------------
      // EVITAR EMAIL DUPLICADO
      // ------------------------------------------------

      if (!sendNotification || job.shippingNotifiedAt) {
        const updatedJob = await prisma.job.update({
          where: {
            id: jobId,
          },
          data: {
            fulfillmentMethod: "shipping",
            trackingNumber,
            trackingNumbers,
            shippingPackages,
          },
        });

        return NextResponse.json({
          success: true,
          alreadySent: Boolean(job.shippingNotifiedAt),
          notificationSent: false,
          method: "shipping",
          trackingNumber,
          trackingNumbers,
          shippingPackages,
          message: "Shipping saved successfully.",
          job: updatedJob,
        });
      }

      // ------------------------------------------------
      // ENVIAR EMAIL SHIPPING
      // ------------------------------------------------

      await sendEmail({
        to: customerEmail,

        subject: `Your Freddy Graphics Order #${jobNumber} Has Shipped`,

        html: `
          <div
            style="
              font-family: Arial, Helvetica, sans-serif;
              width: 100%;
              max-width: 900px;
              margin: 0;
              color: #222222;
              background: #ffffff;
            "
          >

            <div style="padding: 8px;">

              <h1
                style="
                  margin: 0 0 22px;
                  color: #1D2959;
                  font-size: 26px;
                "
              >
                Your Order Has Shipped!
              </h1>

              <p
                style="
                  font-size: 16px;
                  line-height: 1.7;
                  margin: 0 0 18px;
                "
              >
                Hi ${customerName},
              </p>

              <p
                style="
                  font-size: 16px;
                  line-height: 1.7;
                  margin: 0 0 24px;
                "
              >
                Great news! Your Freddy Graphics order
                <strong>#${jobNumber}</strong>
                has been shipped.
              </p>

           
           ${shippingPackages
             .map((item, index) => {
               const trackingUrl = getTrackingUrl(
                 item.carrier,
                 item.trackingNumber,
               );

               const safeNumber = escapeHtml(item.trackingNumber);
               const safeCarrier = escapeHtml(item.carrier);

               return `
      <div style="
        background:#f3f6fa;
        border-left:4px solid #1D2959;
        padding:18px 20px;
        margin-bottom:12px;
      ">
        <div style="
          font-size:12px;
          color:#64748b;
          margin-bottom:8px;
        ">
          PACKAGE ${index + 1} OF ${shippingPackages.length}
        </div>

        <div style="
          font-size:18px;
          font-weight:bold;
          color:#1D2959;
          margin-bottom:12px;
        ">
          ${safeCarrier}
        </div>

        <div style="
          font-size:12px;
          color:#475569;
          margin-bottom:6px;
        ">
          TRACKING NUMBER
        </div>

        ${
          trackingUrl
            ? `
              <a
                href="${escapeHtml(trackingUrl)}"
                target="_blank"
                style="
                  font-size:18px;
                  font-weight:bold;
                  color:#2563eb;
                  text-decoration:underline;
                  word-break:break-all;
                "
              >
                ${safeNumber}
              </a>

              <div style="margin-top:16px;">
                <a
                  href="${escapeHtml(trackingUrl)}"
                  target="_blank"
                  style="
                    display:inline-block;
                    background:#1D2959;
                    color:#ffffff;
                    padding:12px 22px;
                    border-radius:6px;
                    text-decoration:none;
                    font-size:14px;
                    font-weight:bold;
                  "
                >
                  Track Package
                </a>
              </div>
            `
            : `
              <div style="
                font-size:18px;
                font-weight:bold;
                color:#1D2959;
              ">
                ${safeNumber}
              </div>
            `
        }
      </div>
    `;
             })
             .join("")}

  <p
                style="
                  margin-top: 24px;
                  font-size: 15px;
                  line-height: 1.7;
                "
              >
                You can use the Tracking Numbers above to follow
                your shipment with the shipping carrier.
              </p>

              <p
                style="
                  margin-top: 22px;
                  font-size: 15px;
                  line-height: 1.7;
                "
              >
                Thank you for choosing Freddy Graphics!
              </p>

              <p
                style="
                  margin-top: 22px;
                  font-size: 15px;
                "
              >
                <strong>Freddy Graphics LLC</strong>
              </p>

            </div>

            <div
              style="
                padding: 20px 32px;
                background: #f5f7fb;
                color: #777777;
                text-align: center;
                font-size: 12px;
                border-top: 1px solid #e5e7eb;
              "
            >
              Freddy Graphics LLC Â· Newark, New Jersey
            </div>

          </div>
        `,
      });

      // ------------------------------------------------
      // GUARDAR SHIPPING
      // ------------------------------------------------

      const updatedJob = await prisma.job.update({
        where: {
          id: jobId,
        },

        data: {
          fulfillmentMethod: "shipping",
          trackingNumber,
          trackingNumbers,
          shippingPackages,
          shippingNotifiedAt: new Date(),
        },
      });

      console.log(
        `âœ… SHIPPING notification sent for Job #${jobNumber} - ${trackingNumber}`,
      );

      return NextResponse.json({
        success: true,
        method: "shipping",
        trackingNumber,
        trackingNumbers,
        shippingPackages,
        notificationSent: true,
        message: "Shipping notification sent.",
        job: updatedJob,
      });
    }
  } catch (error) {
    console.error("âŒ JOB NOTIFICATION ERROR:", error);

    return NextResponse.json(
      {
        error: "Failed to send notification.",
      },
      {
        status: 500,
      },
    );
  }
}
