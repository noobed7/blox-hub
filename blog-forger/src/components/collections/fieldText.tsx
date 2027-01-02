import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import type { CollectionField } from "@/lib/api/types";

export const toKey = (label: string) =>
  label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** A comma separated list. The text is kept as typed; only the parsed list is reported. */
export const CommaInput = ({
  values,
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "onChange" | "value"> & {
  values: string[];
  onChange: (values: string[]) => void;
}) => {
  const joined = values.join(", ");
  const [draft, setDraft] = useState(joined);
  const reported = useRef(joined);
  useEffect(() => {
    if (joined === reported.current) return;
    reported.current = joined;
    setDraft(joined);
  }, [joined]);
  return (
    <Input
      {...props}
      value={draft}
      onChange={(e) => {
        const next = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
        setDraft(e.target.value);
        reported.current = next.join(", ");
        onChange(next);
      }}
    />
  );
};

/**
 * Item fields for the typed labels. A saved item field keeps its key when it is
 * renamed (entries store their values under it): it is matched by label, else
 * by position when its old label is gone.
 */
export const listItemFieldsFor = (
  labels: string[],
  saved: CollectionField[] = []
): CollectionField[] => {
  const kept = labels.map(
    (label, i) =>
      saved.find((f) => f.label === label) ??
      (saved[i] && !labels.includes(saved[i].label) ? saved[i] : undefined)
  );
  const used = new Set(kept.map((f) => f?.key));
  return labels.map((label, i) => {
    const old = kept[i];
    if (old) return { ...old, label };
    const derived = toKey(label);
    const base = /^[a-z]/.test(derived) ? derived : `item_${i + 1}`;
    let key = base;
    for (let n = 2; used.has(key); n++) key = `${base}_${n}`;
    used.add(key);
    return { label, key, type: "text" as const };
  });
};
