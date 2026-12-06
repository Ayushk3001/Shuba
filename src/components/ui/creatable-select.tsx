"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface SelectOption {
  value: string;
  label: string;
}

interface CreatableSelectProps {
  fieldKey: string;
  defaultOptions: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  includeEmptyOption?: string;
  addNewLabel?: string;
  className?: string;
}

/**
 * Reusable form dropdown that loads/persists custom options in PostgreSQL (`custom_options`)
 * and includes an "+ Add New..." option directly inside the dropdown.
 */
export function CreatableSelect({
  fieldKey,
  defaultOptions,
  value,
  onChange,
  required = false,
  includeEmptyOption,
  addNewLabel = "+ Add New...",
  className = "w-full px-3 py-2 text-sm border border-[#E7E7E7] rounded-lg bg-white",
}: CreatableSelectProps) {
  const [customOptions, setCustomOptions] = useState<SelectOption[]>([]);
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/custom-options?fieldKey=${encodeURIComponent(fieldKey)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.options) {
          setCustomOptions(
            data.options.map((o: { label: string }) => ({
              value: o.label,
              label: o.label,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fieldKey]);

  const mergedOptions = [...defaultOptions];
  for (const co of customOptions) {
    if (
      !mergedOptions.some(
        (m) =>
          m.value.toLowerCase() === co.value.toLowerCase() ||
          m.label.toLowerCase() === co.label.toLowerCase()
      )
    ) {
      mergedOptions.push(co);
    }
  }
  if (
    value &&
    !mergedOptions.some((m) => m.value === value)
  ) {
    mergedOptions.push({ value, label: value });
  }

  async function handleAdd() {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const res = await fetch("/api/custom-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fieldKey, label: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add option");
        return;
      }
      const addedLabel = data.option.label as string;
      setCustomOptions((prev) =>
        prev.some((p) => p.value === addedLabel)
          ? prev
          : [...prev, { value: addedLabel, label: addedLabel }]
      );
      onChange(addedLabel);
      setNewLabel("");
      setAdding(false);
      toast.success(`Added "${addedLabel}"`);
    } finally {
      setSaving(false);
    }
  }

  if (adding) {
    return (
      <div className="flex gap-1.5">
        <input
          autoFocus
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder="Enter new option..."
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            } else if (e.key === "Escape") {
              setAdding(false);
            }
          }}
          className="flex-1 px-2.5 py-1.5 text-sm border border-[#E7E7E7] rounded-lg"
        />
        <Button
          type="button"
          size="sm"
          disabled={saving || !newLabel.trim()}
          onClick={handleAdd}
        >
          Add
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setAdding(false);
            setNewLabel("");
          }}
        >
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <select
      required={required}
      value={value}
      onChange={(e) => {
        if (e.target.value === "__ADD_NEW__") {
          setAdding(true);
          return;
        }
        onChange(e.target.value);
      }}
      className={className}
    >
      {includeEmptyOption !== undefined && (
        <option value="">{includeEmptyOption}</option>
      )}
      {mergedOptions.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
      <option value="__ADD_NEW__">{addNewLabel}</option>
    </select>
  );
}
