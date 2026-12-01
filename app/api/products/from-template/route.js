export const dynamic = "force-dynamic";

import prisma from "@/lib/db";
import { validateShipping } from "@/lib/product-builder/validateShipping";
console.log("🔥 API INITIALIZED /api/products/from-template");

export async function POST(req) {
  console.log("🔥 POST /api/products/from-template");

  try {
    const body = await req.json();

    const {
      name,
      sku,
      description,
      image,
      images,

      category,
      categoryId,
      relatedService,

      basePrice,
      pricingMode,

      // TEMPORAL:
      // Más adelante se llamará configuratorType.
      templateType,

      customFields,
      defaultOptions,
      configuration,

      sinaliteEnabled,
      sinaliteId,
      sinaliteOptions,
      profitMargin,

      showOnWebsite,
    } = body;

    console.log("➡ name:", name);
    console.log("➡ category:", category);
    console.log("➡ categoryId:", categoryId);
    console.log("➡ configurator/templateType:", templateType);

    // -------------------------------------------------------
    // VALIDATION
    // -------------------------------------------------------

    if (!name?.trim()) {
      return Response.json(
        {
          error: "Name is required",
        },
        {
          status: 400,
        },
      );
    }

    // -------------------------------------------------------
    // PRODUCT TYPE / CONFIGURATOR
    // -------------------------------------------------------

    const normalizedCategory =
      category && category !== "standard"
        ? String(category).trim().toLowerCase()
        : null;

    const normalizedTemplateType =
      templateType && templateType !== "standard"
        ? String(templateType).trim().toLowerCase()
        : normalizedCategory;

    // -------------------------------------------------------
    // PRODUCT CATEGORY
    // -------------------------------------------------------

    const normalizedCategoryId =
      categoryId === null || categoryId === undefined || categoryId === ""
        ? null
        : Number(categoryId);

    if (
      normalizedCategoryId !== null &&
      (!Number.isInteger(normalizedCategoryId) || normalizedCategoryId <= 0)
    ) {
      return Response.json(
        {
          error: "Invalid product category.",
        },
        {
          status: 400,
        },
      );
    }

    let selectedProductCategory = null;

    if (normalizedCategoryId !== null) {
      selectedProductCategory = await prisma.productCategory.findUnique({
        where: {
          id: normalizedCategoryId,
        },
      });

      if (!selectedProductCategory) {
        return Response.json(
          {
            error: "Product category not found.",
          },
          {
            status: 400,
          },
        );
      }
    }

    // -------------------------------------------------------
    // DEFAULT OPTIONS
    // -------------------------------------------------------
    //
    // Product is now the source of truth.
    //
    // configuration is kept temporarily for compatibility
    // with older callers.
    // -------------------------------------------------------

    const resolvedDefaultOptions =
      defaultOptions &&
      typeof defaultOptions === "object" &&
      !Array.isArray(defaultOptions)
        ? defaultOptions
        : configuration &&
            typeof configuration === "object" &&
            !Array.isArray(configuration)
          ? configuration
          : {};

    // -------------------------------------------------------
    // SHIPPING VALIDATION
    // -------------------------------------------------------

    const shippingValidation = validateShipping(
      resolvedDefaultOptions.shipping,
    );

    if (!shippingValidation.valid) {
      return Response.json(
        {
          error: shippingValidation.error,
        },
        {
          status: 400,
        },
      );
    }

    if (shippingValidation.config) {
      resolvedDefaultOptions.shipping = shippingValidation.config;
    }

    // -------------------------------------------------------
    // SOCIAL VINYL VALIDATION
    // -------------------------------------------------------

    if (
      normalizedTemplateType === "social-vinyl" ||
      normalizedCategory === "social-vinyl"
    ) {
      const config = resolvedDefaultOptions.socialVinyl;

      if (!config || config.previewType !== "social-vinyl") {
        return Response.json(
          { error: "Social Vinyl configuration is required." },
          { status: 400 },
        );
      }

      const isValidWidth = (value) =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0 &&
        Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;

      const minWidth = config.minWidth;
      const maxWidth = config.maxWidth;
      const defaultWidth = config.defaultWidth;

      if (
        !isValidWidth(minWidth) ||
        !isValidWidth(maxWidth) ||
        !isValidWidth(defaultWidth) ||
        maxWidth < minWidth ||
        defaultWidth < minWidth ||
        defaultWidth > maxWidth
      ) {
        return Response.json(
          { error: "Invalid Social Vinyl dimensions." },
          { status: 400 },
        );
      }

      const widthPricing = config.widthPricing;

      if (!Array.isArray(widthPricing) || widthPricing.length === 0) {
        return Response.json(
          { error: "Width pricing is required." },
          { status: 400 },
        );
      }

      const invalidRows = widthPricing.some(
        (row) =>
          !row ||
          !isValidWidth(row.minWidth) ||
          !isValidWidth(row.maxWidth) ||
          !Number.isFinite(row.unitPrice) ||
          row.unitPrice <= 0 ||
          row.minWidth > row.maxWidth ||
          row.minWidth < minWidth ||
          row.maxWidth > maxWidth,
      );

      if (invalidRows) {
        return Response.json(
          { error: "Invalid Social Vinyl pricing ranges." },
          { status: 400 },
        );
      }

      const sortedPricing = [...widthPricing].sort(
        (a, b) => a.minWidth - b.minWidth,
      );

      const toHundredths = (value) => Math.round(value * 100);

      const invalidCoverage = sortedPricing.some((row, index) => {
        const previous = sortedPricing[index - 1];

        return (
          (index === 0 &&
            toHundredths(row.minWidth) !== toHundredths(minWidth)) ||
          (previous &&
            toHundredths(row.minWidth) !==
              toHundredths(previous.maxWidth) + 1) ||
          (index === sortedPricing.length - 1 &&
            toHundredths(row.maxWidth) !== toHundredths(maxWidth))
        );
      });

      if (invalidCoverage) {
        return Response.json(
          {
            error:
              "Pricing ranges must cover all widths without gaps or overlaps.",
          },
          { status: 400 },
        );
      }

      const requiredOptions = [
        config.availableFonts,
        config.availableNetworks,
        config.availableIconStyles,
        config.colors,
      ];

      if (
        requiredOptions.some(
          (options) => !Array.isArray(options) || options.length === 0,
        )
      ) {
        return Response.json(
          {
            error: "Select at least one font, network, icon style and color.",
          },
          { status: 400 },
        );
      }

      resolvedDefaultOptions.socialVinyl = {
        ...config,
        widthPricing: sortedPricing,
      };
    }

    // -------------------------------------------------------
    // VINYL LETTERING VALIDATION
    // -------------------------------------------------------

    if (
      normalizedTemplateType === "vinyl-lettering" ||
      normalizedCategory === "vinyl-lettering"
    ) {
      const config = resolvedDefaultOptions.vinylLettering;

      const invalid = (error) => Response.json({ error }, { status: 400 });

      if (!config || config.previewType !== "vinyl-lettering") {
        return invalid("Vinyl Lettering configuration is required.");
      }

      const isValidWidth = (value) =>
        typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0 &&
        Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;

      const minWidth = config.minWidth;
      const maxWidth = config.maxWidth;
      const defaultWidth = config.defaultWidth;

      if (
        !isValidWidth(minWidth) ||
        !isValidWidth(maxWidth) ||
        !isValidWidth(defaultWidth) ||
        maxWidth < minWidth ||
        defaultWidth < minWidth ||
        defaultWidth > maxWidth
      ) {
        return invalid("Invalid Vinyl Lettering dimensions.");
      }

      // WIDTH PRICING

      const widthPricing = config.widthPricing;

      if (!Array.isArray(widthPricing) || widthPricing.length === 0) {
        return invalid("Width pricing is required.");
      }

      const invalidRows = widthPricing.some(
        (row) =>
          !row ||
          !isValidWidth(row.minWidth) ||
          !isValidWidth(row.maxWidth) ||
          !Number.isFinite(row.unitPrice) ||
          row.unitPrice <= 0 ||
          row.minWidth > row.maxWidth ||
          row.minWidth < minWidth ||
          row.maxWidth > maxWidth,
      );

      if (invalidRows) {
        return invalid("Invalid Vinyl Lettering pricing ranges.");
      }

      const sortedPricing = [...widthPricing].sort(
        (a, b) => a.minWidth - b.minWidth,
      );

      const toHundredths = (value) => Math.round(value * 100);

      const invalidCoverage = sortedPricing.some((row, index) => {
        const previous = sortedPricing[index - 1];

        return (
          (index === 0 &&
            toHundredths(row.minWidth) !== toHundredths(minWidth)) ||
          (previous &&
            toHundredths(row.minWidth) !==
              toHundredths(previous.maxWidth) + 1) ||
          (index === sortedPricing.length - 1 &&
            toHundredths(row.maxWidth) !== toHundredths(maxWidth))
        );
      });

      if (invalidCoverage) {
        return invalid(
          "Pricing ranges must cover all widths without gaps or overlaps.",
        );
      }

      // FONTS

      if (
        !Array.isArray(config.availableFonts) ||
        config.availableFonts.length === 0 ||
        config.availableFonts.some(
          (font) => typeof font !== "string" || !font.trim(),
        )
      ) {
        return invalid("Select at least one valid font.");
      }

      // VINYL COLORS

      if (
        !Array.isArray(config.colors) ||
        config.colors.length === 0 ||
        config.colors.some(
          (color) =>
            !color ||
            typeof color.name !== "string" ||
            !color.name.trim() ||
            typeof color.value !== "string" ||
            !/^#[0-9a-fA-F]{6}$/.test(color.value),
        )
      ) {
        return invalid("Select at least one valid vinyl color.");
      }

      // SECOND LINE

      const secondLineEnabled = config.secondLineEnabled ?? true;
      const secondLinePrice = config.secondLinePrice ?? 10;
      const secondLinePlaceholder =
        config.secondLinePlaceholder ?? "Your second line";

      if (typeof secondLineEnabled !== "boolean") {
        return invalid("Invalid second line setting.");
      }

      if (
        typeof secondLinePrice !== "number" ||
        !Number.isFinite(secondLinePrice) ||
        secondLinePrice < 0 ||
        Math.abs(secondLinePrice * 100 - Math.round(secondLinePrice * 100)) >
          0.000001
      ) {
        return invalid("Invalid second line price.");
      }

      if (typeof secondLinePlaceholder !== "string") {
        return invalid("Invalid second line placeholder.");
      }

      // QUANTITY DISCOUNT

      const quantityDiscount = config.quantityDiscount ?? {
        enabled: false,
        minQuantity: 2,
        percentage: 15,
      };

      if (typeof quantityDiscount.enabled !== "boolean") {
        return invalid("Invalid quantity discount setting.");
      }

      if (quantityDiscount.enabled) {
        if (
          !Number.isSafeInteger(quantityDiscount.minQuantity) ||
          quantityDiscount.minQuantity < 2 ||
          !Number.isFinite(quantityDiscount.percentage) ||
          quantityDiscount.percentage <= 0 ||
          quantityDiscount.percentage > 99
        ) {
          return invalid("Invalid quantity discount.");
        }
      }

      // SAVE VINYL LETTERING CONFIGURATION

      resolvedDefaultOptions.vinylLettering = {
        ...config,
        previewType: "vinyl-lettering",
        widthPricing: sortedPricing,
        secondLineEnabled,
        secondLinePrice,
        secondLinePlaceholder,
        quantityDiscount,
      };
    }
    // -------------------------------------------------------
    // CUSTOM FIELDS
    // -------------------------------------------------------

    const resolvedCustomFields =
      customFields &&
      typeof customFields === "object" &&
      !Array.isArray(customFields)
        ? customFields
        : {};

    // -------------------------------------------------------
    // IMAGES
    // -------------------------------------------------------

    const normalizedImages = Array.isArray(images)
      ? images
          .filter((item) => item?.url)
          .map((item, index) => ({
            url: item.url,
            position: index,
            isPrimary: item.url === image || Boolean(item.isPrimary),
          }))
      : [];

    // Ensure exactly one primary image if images exist.
    if (
      normalizedImages.length > 0 &&
      !normalizedImages.some((item) => item.isPrimary)
    ) {
      normalizedImages[0].isPrimary = true;
    }

    // -------------------------------------------------------
    // CREATE PRODUCT
    // -------------------------------------------------------

    const product = await prisma.product.create({
      data: {
        name: name.trim(),

        sku: sku && String(sku).trim() ? String(sku).trim() : null,

        description:
          description && String(description).trim()
            ? String(description).trim()
            : "",

        image:
          image ||
          normalizedImages.find((item) => item.isPrimary)?.url ||
          normalizedImages[0]?.url ||
          null,

        ...(normalizedImages.length > 0
          ? {
              images: {
                create: normalizedImages,
              },
            }
          : {}),

        // ---------------------------------------------------
        // CONFIGURATOR TYPE
        //
        // category/templateType todavía son campos legacy.
        // Después los reemplazaremos por configuratorType.
        // ---------------------------------------------------

        category: normalizedCategory,

        templateType: normalizedTemplateType,

        // ---------------------------------------------------
        // PRODUCT CATEGORY
        // ---------------------------------------------------

        ...(normalizedCategoryId !== null
          ? {
              productCategory: {
                connect: {
                  id: normalizedCategoryId,
                },
              },
            }
          : {}),

        // ---------------------------------------------------
        // RELATED SERVICE
        // ---------------------------------------------------

        relatedService:
          relatedService && String(relatedService).trim()
            ? String(relatedService).trim()
            : null,

        // ---------------------------------------------------
        // PRICING
        // ---------------------------------------------------

        pricingMode:
          pricingMode && String(pricingMode).trim()
            ? String(pricingMode).trim()
            : "manual",

        basePrice: Number(basePrice ?? 0),

        profitMargin: Number(profitMargin ?? 1.5),

        // ---------------------------------------------------
        // PRODUCT CONFIGURATION
        // ---------------------------------------------------

        customFields: resolvedCustomFields,

        defaultOptions: resolvedDefaultOptions,

        // ---------------------------------------------------
        // SINALITE
        // ---------------------------------------------------

        sinaliteEnabled: Boolean(sinaliteEnabled),

        sinaliteId:
          sinaliteId === null || sinaliteId === undefined || sinaliteId === ""
            ? null
            : Number(sinaliteId),

        sinaliteOptions: sinaliteOptions || null,

        // ---------------------------------------------------
        // WEBSITE
        // ---------------------------------------------------

        showOnWebsite: Boolean(showOnWebsite),
      },

      include: {
        productCategory: true,

        images: {
          orderBy: {
            position: "asc",
          },
        },
      },
    });

    // -------------------------------------------------------
    // SUCCESS
    // -------------------------------------------------------

    console.log("✅ PRODUCT CREATED:", {
      id: product.id,
      name: product.name,
      category: product.category,
      productCategory: product.productCategory?.name || null,
      templateType: product.templateType,
    });

    return Response.json(product, {
      status: 201,
    });
  } catch (err) {
    console.error("❌ ERROR:", err);

    return Response.json(
      {
        error: err instanceof Error ? err.message : "Unexpected server error",
      },
      {
        status: 500,
      },
    );
  }
}
