"use client";

const AVAILABLE_FONTS = [
  "Arial Bold",
  "Arial Black",
  "Impact",
  "Helvetica Bold",
  "Block",
  "Burnerd",
  "Marker",
  "Script",
  "Stencil",
  "Balloon",
  "Britain",
  "Times",
  "Vampire Wars",
  "American Captain",
  "Brunson",
  "Coolvetica",
  "Dragon Slayer",
  "Komika Axis",
];

const DEFAULT_VINYL_COLORS = [
  { name: "White", value: "#FFFFFF" },
  { name: "Black", value: "#231F20" },
  { name: "Red", value: "#FF0000" },
  { name: "Blue", value: "#10069F" },
  { name: "Cool Blue", value: "#009FE3" },
  { name: "Navy", value: "#080866" },
  { name: "Green", value: "#008A17" },
  { name: "Hunter", value: "#00520D" },
  { name: "Yellow", value: "#FFE500" },
  { name: "Orange", value: "#FF9200" },
  { name: "Maroon", value: "#A90000" },
  { name: "Charcoal", value: "#666666" },
];

type WidthPrice = {
  minWidth: number;
  maxWidth: number;
  unitPrice: number;
};

type VinylColor = {
  name: string;
  value: string;
};
type QuantityDiscount = {
  enabled: boolean;
  minQuantity: number;
  percentage: number;
};
type VinylLetteringConfig = {
  enabled: boolean;
  previewType: "vinyl-lettering";
  minWidth: number;
  maxWidth: number;
  defaultWidth: number;
  placeholder: string;
  secondLineEnabled: boolean;
  secondLinePrice: number;
  secondLinePlaceholder: string;
  availableFonts: string[];
  colors: VinylColor[];
  widthPricing: WidthPrice[];
  quantityDiscount: QuantityDiscount;
};

type Props = {
  product: {
    vinylLettering?: Partial<VinylLetteringConfig>;
  };
  update: (values: { vinylLettering: VinylLetteringConfig }) => void;
};

export const DEFAULT_CONFIG: VinylLetteringConfig = {
  enabled: true,
  previewType: "vinyl-lettering",
  minWidth: 1,
  maxWidth: 15,
  defaultWidth: 10,
  placeholder: "Your Text",
  secondLineEnabled: true,
  secondLinePrice: 10,
  secondLinePlaceholder: "Your second line",
  quantityDiscount: {
    enabled: false,
    minQuantity: 2,
    percentage: 15,
  },
  availableFonts: AVAILABLE_FONTS,
  colors: DEFAULT_VINYL_COLORS,
  widthPricing: [
    { minWidth: 1, maxWidth: 3, unitPrice: 0 },
    { minWidth: 3.01, maxWidth: 6, unitPrice: 0 },
    { minWidth: 6.01, maxWidth: 10, unitPrice: 0 },
    { minWidth: 10.01, maxWidth: 15, unitPrice: 0 },
  ],
};

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const LABEL_CLASS = "mb-2 block text-sm font-semibold text-gray-700";

export default function VinylLetteringProduct({ product, update }: Props) {
  const config: VinylLetteringConfig = {
    ...DEFAULT_CONFIG,
    ...product.vinylLettering,
  };

  function updateConfig(values: Partial<VinylLetteringConfig>) {
    update({
      vinylLettering: {
        ...config,
        ...values,
        previewType: "vinyl-lettering",
      },
    });
  }

  function toggleOption(
    key: "availableFonts",
    value: string,
  ) {
    const current = config[key];

    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];

    updateConfig({
      [key]: next,
    });
  }

  // WIDTH PRICING

  function updatePrice(index: number, values: Partial<WidthPrice>) {
    const widthPricing = config.widthPricing.map((row, rowIndex) =>
      rowIndex === index ? { ...row, ...values } : row,
    );

    updateConfig({ widthPricing });
  }

  function addPrice() {
    const lastWidth = Math.max(
      config.minWidth - 0.01,
      ...config.widthPricing.map((row) => row.maxWidth),
    );

    const minWidth = Number((lastWidth + 0.01).toFixed(2));

    if (minWidth > config.maxWidth) {
      alert("Increase Maximum Width or edit the existing pricing ranges.");
      return;
    }

    updateConfig({
      widthPricing: [
        ...config.widthPricing,
        {
          minWidth,
          maxWidth: config.maxWidth,
          unitPrice: 0,
        },
      ],
    });
  }

  function removePrice(index: number) {
    updateConfig({
      widthPricing: config.widthPricing.filter(
        (_, rowIndex) => rowIndex !== index,
      ),
    });
  }

  // COLORS

  function addColor() {
    const name = prompt("Color name:");

    if (!name?.trim()) return;

    const value = prompt("Hex color:", "#000000");

    if (!value?.trim()) return;

    if (!/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
      alert("Enter a valid HEX color.");
      return;
    }

    updateConfig({
      colors: [
        ...config.colors,
        {
          name: name.trim(),
          value: value.trim(),
        },
      ],
    });
  }

  function removeColor(index: number) {
    updateConfig({
      colors: config.colors.filter((_, colorIndex) => colorIndex !== index),
    });
  }

  // VALIDATION

  const sortedPricing = [...config.widthPricing].sort(
    (a, b) => a.minWidth - b.minWidth,
  );

  const cents = (value: number) => Math.round(value * 100);

  const invalidPricing =
    sortedPricing.length === 0 ||
    sortedPricing.some((row, index) => {
      const previous = sortedPricing[index - 1];

      return (
        !Number.isFinite(row.minWidth) ||
        !Number.isFinite(row.maxWidth) ||
        !Number.isFinite(row.unitPrice) ||
        row.minWidth < config.minWidth ||
        row.maxWidth > config.maxWidth ||
        row.minWidth > row.maxWidth ||
        row.unitPrice <= 0 ||
        (index === 0 && cents(row.minWidth) !== cents(config.minWidth)) ||
        (previous && cents(row.minWidth) !== cents(previous.maxWidth) + 1) ||
        (index === sortedPricing.length - 1 &&
          cents(row.maxWidth) !== cents(config.maxWidth))
      );
    });

  const invalidDimensions =
    config.minWidth <= 0 ||
    config.maxWidth < config.minWidth ||
    config.defaultWidth < config.minWidth ||
    config.defaultWidth > config.maxWidth;

  function renderOptions(
    options: { id: string; name: string }[],
    key: "availableFonts",
  ) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const selected = config[key].includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => toggleOption(key, option.id)}
              className={`flex items-center justify-between rounded-lg border px-3 py-3 text-left text-sm transition ${
                selected
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {option.name}

              <span
                className={`flex h-5 w-5 items-center justify-center rounded border text-xs ${
                  selected
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-gray-300 text-transparent"
                }`}
              >
                ✓
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
      {/* HEADER */}

      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900">
          Vinyl Lettering Configuration
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Configure dimensions, width pricing, second line, fonts and vinyl colors.
        </p>
      </div>

      <label className="mb-6 flex items-center gap-3 text-sm font-medium text-gray-700">
        <input
          type="checkbox"
          checked={config.enabled}
          onChange={(event) =>
            updateConfig({
              enabled: event.target.checked,
            })
          }
          className="h-4 w-4"
        />
        Enable Vinyl Lettering Configurator
      </label>

      {/* DIMENSIONS */}

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Minimum Width (in)</label>

          <input
            type="number"
            min="0.01"
            step="0.01"
            value={config.minWidth}
            onChange={(event) =>
              updateConfig({
                minWidth: Number(event.target.value),
              })
            }
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Maximum Width (in)</label>

          <input
            type="number"
            min="0.01"
            step="0.01"
            value={config.maxWidth}
            onChange={(event) =>
              updateConfig({
                maxWidth: Number(event.target.value),
              })
            }
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Default Width (in)</label>

          <input
            type="number"
            min={config.minWidth}
            max={config.maxWidth}
            step="0.01"
            value={config.defaultWidth}
            onChange={(event) =>
              updateConfig({
                defaultWidth: Number(event.target.value),
              })
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {invalidDimensions && (
        <p className="mb-5 text-sm text-red-600">
          Please check the minimum, maximum and default width values.
        </p>
      )}

      {/* PLACEHOLDER */}

      <div className="mb-8">
        <label className={LABEL_CLASS}>Text Placeholder</label>

        <input
          type="text"
          value={config.placeholder}
          onChange={(event) =>
            updateConfig({
              placeholder: event.target.value,
            })
          }
          className={INPUT_CLASS}
        />
      </div>

      {/* SECOND LINE */}
      <div className="mb-8 border-t border-gray-200 pt-6">
        <h3 className="mb-4 text-sm font-semibold text-gray-900">Second Line</h3>
        <label className="mb-4 flex items-center gap-3 text-sm font-medium text-gray-700">
          <input type="checkbox" checked={config.secondLineEnabled}
            onChange={(event) => updateConfig({ secondLineEnabled: event.target.checked })}
            className="h-4 w-4" />
          Enable Second Line
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>Second Line Price ($ per unit)</label>
            <input type="number" min="0" step="0.01" disabled={!config.secondLineEnabled}
              value={config.secondLinePrice}
              onChange={(event) => updateConfig({ secondLinePrice: Math.max(0, Number(event.target.value) || 0) })}
              className={`${INPUT_CLASS} disabled:bg-gray-100`} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Second Line Placeholder</label>
            <input type="text" disabled={!config.secondLineEnabled}
              value={config.secondLinePlaceholder}
              onChange={(event) => updateConfig({ secondLinePlaceholder: event.target.value })}
              className={`${INPUT_CLASS} disabled:bg-gray-100`} />
          </div>
        </div>
      </div>

      {/* PRICING */}

      <div className="mb-8 border-t border-gray-200 pt-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              Pricing by Width
            </h3>

            <p className="mt-1 text-xs text-gray-500">
              Set the unit price for each width range.
            </p>
          </div>

          <button
            type="button"
            onClick={addPrice}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-50"
          >
            + Add Price Range
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="p-3">Min Width</th>
                <th className="p-3">Max Width</th>
                <th className="p-3">Unit Price ($)</th>
                <th className="p-3"></th>
              </tr>
            </thead>

            <tbody>
              {config.widthPricing.map((row, index) => (
                <tr key={index} className="border-b border-gray-100">
                  <td className="p-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.minWidth}
                      onChange={(event) =>
                        updatePrice(index, {
                          minWidth: Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </td>

                  <td className="p-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.maxWidth}
                      onChange={(event) =>
                        updatePrice(index, {
                          maxWidth: Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </td>

                  <td className="p-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.unitPrice}
                      onChange={(event) =>
                        updatePrice(index, {
                          unitPrice: Number(event.target.value),
                        })
                      }
                      className={INPUT_CLASS}
                    />
                  </td>

                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => removePrice(index)}
                      className="text-lg text-red-600"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {invalidPricing && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Enter positive prices and make sure the ranges cover all available
            widths without gaps or overlaps.
          </div>
        )}
      </div>
      {/* QUANTITY DISCOUNT */}

      <div className="mb-8 border-t border-gray-200 pt-6">
        <h3 className="text-sm font-semibold text-gray-900">
          Quantity Discount
        </h3>

        <p className="mt-1 mb-4 text-xs text-gray-500">
          Offer a percentage discount when customers purchase multiple units.
        </p>

        <label className="mb-4 flex items-center gap-3 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            checked={config.quantityDiscount.enabled}
            onChange={(event) =>
              updateConfig({
                quantityDiscount: {
                  ...config.quantityDiscount,
                  enabled: event.target.checked,
                },
              })
            }
            className="h-4 w-4"
          />
          Enable Quantity Discount
        </label>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Minimum Quantity</label>

            <input
              type="number"
              min="2"
              step="1"
              disabled={!config.quantityDiscount.enabled}
              value={config.quantityDiscount.minQuantity}
              onChange={(event) =>
                updateConfig({
                  quantityDiscount: {
                    ...config.quantityDiscount,
                    minQuantity: Math.max(
                      2,
                      Math.floor(Number(event.target.value) || 2),
                    ),
                  },
                })
              }
              className={`${INPUT_CLASS} disabled:bg-gray-100`}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Discount (%)</label>

            <input
              type="number"
              min="0"
              max="99"
              step="0.01"
              disabled={!config.quantityDiscount.enabled}
              value={config.quantityDiscount.percentage}
              onChange={(event) =>
                updateConfig({
                  quantityDiscount: {
                    ...config.quantityDiscount,
                    percentage: Math.min(
                      99,
                      Math.max(0, Number(event.target.value) || 0),
                    ),
                  },
                })
              }
              className={`${INPUT_CLASS} disabled:bg-gray-100`}
            />
          </div>
        </div>

        {config.quantityDiscount.enabled && (
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            Buy {config.quantityDiscount.minQuantity} or more units and save{" "}
            {config.quantityDiscount.percentage}%.
          </div>
        )}
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        {/* FONTS */}

        <div>
          <h3 className={LABEL_CLASS}>Available Fonts</h3>

          {renderOptions(
            AVAILABLE_FONTS.map((font) => ({
              id: font,
              name: font,
            })),
            "availableFonts",
          )}
        </div>

        {/* COLORS */}

        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-900">
              Vinyl Colors
            </h3>

            <button
              type="button"
              onClick={addColor}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-50"
            >
              + Add Color
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {config.colors.map((color, index) => (
              <div
                key={`${color.name}-${index}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border border-gray-300"
                    style={{
                      backgroundColor: color.value,
                    }}
                  />

                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-gray-800">
                      {color.name}
                    </div>

                    <div className="text-xs text-gray-500">{color.value}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeColor(index)}
                  className="text-red-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CONFIGURATION INFO */}

      <div className="mt-8 rounded-xl border border-gray-200 bg-gray-50 p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          Preview Type
        </div>

        <div className="mt-1 text-sm font-medium text-gray-900">
          vinyl-lettering
        </div>
      </div>
    </section>
  );
}
