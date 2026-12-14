"use client";

import { Search, X } from "lucide-react";

export default function SearchBar({
  value,
  onChange,
  placeholder = "Search job, invoice, website order, product or client...",
}) {
  return (
    <div className="mt-5 bg-white border rounded-2xl p-4 shadow-sm">
      <div className="relative max-w-2xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />

        <input
          className="w-full pl-11 pr-12 py-3 border rounded-xl outline-none focus:border-blue-500"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />

        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        )}
      </div>
    </div>
  );
}
