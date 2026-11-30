const SHIPPING_METHODS = ["legacy", "flat", "per-unit", "quantity", "free"];

function isValidMoney(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isSafeInteger(Math.round(value * 100)) &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.000001
  );
}

export function validateShipping(shipping) {
  // Compatibility with existing products.
  if (shipping === undefined) {
    return { valid: true };
  }

  function fail(error) {
    return { valid: false, error };
  }

  if (!shipping || typeof shipping !== "object" || Array.isArray(shipping)) {
    return fail("Invalid shipping configuration.");
  }

  const config = { ...shipping };

  /* ======================================================
     FULFILLMENT METHODS
  ====================================================== */

  if (
    typeof config.allowPickup !== "boolean" ||
    typeof config.allowShipping !== "boolean"
  ) {
    return fail("Invalid fulfillment settings.");
  }

  if (!config.allowPickup && !config.allowShipping) {
    return fail("At least one fulfillment method must be enabled.");
  }

  if (!SHIPPING_METHODS.includes(config.method)) {
    return fail("Invalid shipping method.");
  }

  if (!config.allowShipping) {
    return { valid: true, config };
  }

  /* ======================================================
     FLAT RATE
  ====================================================== */

  if (config.method === "flat" && !isValidMoney(config.flatRate)) {
    return fail("Invalid flat shipping rate.");
  }

  /* ======================================================
     PER UNIT
  ====================================================== */

  if (config.method === "per-unit" && !isValidMoney(config.perUnitRate)) {
    return fail("Invalid shipping rate per unit.");
  }

  /* ======================================================
     QUANTITY BASED
  ====================================================== */

  if (config.method === "quantity") {
    if (
      !Array.isArray(config.quantityRates) ||
      config.quantityRates.length === 0
    ) {
      return fail("At least one shipping rate is required.");
    }

    const invalidRows = config.quantityRates.some(
      (row) =>
        !row ||
        !Number.isSafeInteger(row.minQty) ||
        row.minQty < 1 ||
        (row.maxQty !== null &&
          (!Number.isSafeInteger(row.maxQty) || row.maxQty < row.minQty)) ||
        !isValidMoney(row.price),
    );

    if (invalidRows) {
      return fail("Invalid shipping quantity ranges.");
    }

    const sortedRates = [...config.quantityRates].sort(
      (a, b) => a.minQty - b.minQty,
    );

    if (sortedRates[0].minQty !== 1) {
      return fail("Shipping quantity ranges must start at 1.");
    }

    for (let i = 1; i < sortedRates.length; i++) {
      const previous = sortedRates[i - 1];
      const current = sortedRates[i];

      if (previous.maxQty === null || current.minQty !== previous.maxQty + 1) {
        return fail("Shipping ranges cannot have gaps or overlaps.");
      }
    }

    const lastRate = sortedRates[sortedRates.length - 1];

    if (lastRate.maxQty !== null) {
      return fail(
        "The last shipping range must have an unlimited maximum quantity.",
      );
    }

    config.quantityRates = sortedRates;
  }

  /* ======================================================
     FREE SHIPPING MINIMUM
  ====================================================== */

  if (config.method !== "legacy" && config.method !== "free") {
    if (typeof config.freeShippingEnabled !== "boolean") {
      return fail("Invalid free shipping settings.");
    }

    if (
      config.freeShippingEnabled &&
      (!isValidMoney(config.freeShippingMinimum) ||
        config.freeShippingMinimum <= 0)
    ) {
      return fail("Invalid free shipping minimum.");
    }
  }

  return {
    valid: true,
    config,
  };
}
