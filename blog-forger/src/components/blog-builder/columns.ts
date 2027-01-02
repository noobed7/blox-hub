import { createContext } from "react";
import type { BlogComponent } from "./types";
import type { Zone } from "./tree";

export interface ColumnProps {
  parentId: string;
  zone: Zone;
  blocks: BlogComponent[];
  label: string;
}

/** Set by the builder canvas to make columns editable; elsewhere they are plain previews. */
export const ColumnContext = createContext<((props: ColumnProps) => React.ReactNode) | null>(null);
