"use client";

export type ShippingConfig = {
  allowPickup: boolean;
  allowShipping: boolean;
  method: "legacy" | "flat" | "per-unit" | "quantity" | "free";
  flatRate: number;
  perUnitRate: number;
  freeShippingEnabled: boolean;
  freeShippingMinimum: number;
  quantityRates: {
    minQty: number;
    maxQty: number | null;
    price: number;
  }[];
};

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  allowPickup: true,
  allowShipping: true,
  method: "legacy",
  flatRate: 10,
  perUnitRate: 0,
  freeShippingEnabled: false,
  freeShippingMinimum: 200,
  quantityRates: [],
};

type Props = {
  product: {
    shipping?: ShippingConfig;
  };
  update: (values: { shipping: ShippingConfig }) => void;
};

export default function ShippingSettings({ product, update }: Props) {
  const config = {
    ...DEFAULT_SHIPPING_CONFIG,
    ...product.shipping,
  };

  function updateConfig(values: Partial<ShippingConfig>) {
    update({
      shipping: {
        ...config,
        ...values,
      },
    });
  }

  function updateRate(
    index: number,
    values: Partial<ShippingConfig["quantityRates"][number]>,
  ) {
    updateConfig({
      quantityRates: config.quantityRates.map((row, i) =>
        i === index ? { ...row, ...values } : row,
      ),
    });
  }

  function addRate() {
    const last = config.quantityRates.at(-1);

    const minQty = last ? (last.maxQty ?? last.minQty) + 1 : 1;

    updateConfig({
      quantityRates: [
        ...config.quantityRates,
        {
          minQty,
          maxQty: minQty + 4,
          price: 0,
        },
      ],
    });
  }

  function removeRate(index: number) {
    updateConfig({
      quantityRates: config.quantityRates.filter((_, i) => i !== index),
    });
  }

  const inputClass = "w-full rounded-md border border-gray-300 px-3 py-2";

  return (
    <section className="space-y-5 rounded-lg border border-gray-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Shipping Settings</h2>

        <p className="mt-1 text-sm text-gray-500">
          Configure pickup and shipping rates for this product.
        </p>
      </div>

      {/* FULFILLMENT METHODS */}

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.allowPickup}
            onChange={(e) =>
              updateConfig({
                allowPickup: e.target.checked,
              })
            }
          />
          Allow Local Pickup
        </label>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.allowShipping}
            onChange={(e) =>
              updateConfig({
                allowShipping: e.target.checked,
              })
            }
          />
          Allow Shipping
        </label>
      </div>

      {!config.allowPickup && !config.allowShipping && (
        <p className="text-sm text-red-600">
          At least one fulfillment method must be enabled.
        </p>
      )}

      {config.allowShipping && (
        <>
          {/* SHIPPING METHOD */}

          <div>
            <label className="mb-2 block text-sm font-medium">
              Shipping Method
            </label>

            <select
              className={inputClass}
              value={config.method}
              onChange={(e) =>
                updateConfig({
                  method: e.target.value as ShippingConfig["method"],
                })
              }
            >
              <option value="legacy">Legacy Rate</option>

              <option value="flat">Flat Rate</option>

              <option value="per-unit">Per Unit</option>

              <option value="quantity">Quantity Based</option>

              <option value="free">Free Shipping</option>
            </select>
          </div>

          {config.method === "legacy" && (
            <p className="rounded-md bg-gray-100 p-3 text-sm text-gray-600">
              Uses the existing website shipping policy: $15 flat rate and free
              shipping on orders of $200 or more.
            </p>
          )}

          {/* FLAT RATE */}

          {config.method === "flat" && (
            <div>
              <label className="mb-2 block text-sm font-medium">
                Shipping Price ($)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={config.flatRate}
                onChange={(e) =>
                  updateConfig({
                    flatRate: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          )}

          {/* PER UNIT */}

          {config.method === "per-unit" && (
            <div>
              <label className="mb-2 block text-sm font-medium">
                Shipping Price per Unit ($)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={config.perUnitRate}
                onChange={(e) =>
                  updateConfig({
                    perUnitRate: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          )}

          {/* QUANTITY BASED */}

          {config.method === "quantity" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold">Shipping by Quantity</h3>

                <button
                  type="button"
                  onClick={addRate}
                  className="rounded-md bg-[#1D2959] px-4 py-2 text-sm text-white"
                >
                  + Add Rate
                </button>
              </div>

              {config.quantityRates.length === 0 && (
                <p className="text-sm text-gray-500">
                  No shipping rates configured.
                </p>
              )}

              {config.quantityRates.map((row, index) => (
                <div
                  key={index}
                  className="grid grid-cols-2 items-end gap-3 rounded-md border p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
                >
                  <div>
                    <label className="mb-1 block text-xs text-gray-500">
                      Min. Qty
                    </label>

                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={inputClass}
                      value={row.minQty}
                      onChange={(e) =>
                        updateRate(index, {
                          minQty: Math.max(
                            1,
                            Math.floor(Number(e.target.value) || 1),
                          ),
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-gray-500">
                      Max. Qty
                    </label>

                    <input
                      type="number"
                      min={row.minQty}
                      step="1"
                      placeholder="Unlimited"
                      className={inputClass}
                      value={row.maxQty ?? ""}
                      onChange={(e) =>
                        updateRate(index, {
                          maxQty:
                            e.target.value === ""
                              ? null
                              : Math.max(
                                  row.minQty,
                                  Math.floor(Number(e.target.value)),
                                ),
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-gray-500">
                      Shipping ($)
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={row.price}
                      onChange={(e) =>
                        updateRate(index, {
                          price: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeRate(index)}
                    className="rounded-md border border-red-200 px-3 py-2 text-sm text-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}

              <p className="text-xs text-gray-500">
                Leave Max. Qty empty for an unlimited upper range.
              </p>
            </div>
          )}

          {/* FREE SHIPPING */}

          {config.method === "free" && (
            <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">
              This product qualifies for free shipping.
            </p>
          )}

          {/* FREE SHIPPING MINIMUM */}

          {config.method !== "free" && config.method !== "legacy" && (
            <div className="space-y-3 border-t pt-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.freeShippingEnabled}
                  onChange={(e) =>
                    updateConfig({
                      freeShippingEnabled: e.target.checked,
                    })
                  }
                />
                Enable Free Shipping Minimum
              </label>

              {config.freeShippingEnabled && (
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Free Shipping Minimum ($)
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={inputClass}
                    value={config.freeShippingMinimum}
                    onChange={(e) =>
                      updateConfig({
                        freeShippingMinimum: Math.max(
                          0.01,
                          Number(e.target.value) || 0.01,
                        ),
                      })
                    }
                  />

                  <p className="mt-2 text-sm text-green-700">
                    Free shipping when the discounted subtotal of this product
                    reaches ${config.freeShippingMinimum.toFixed(2)}.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
