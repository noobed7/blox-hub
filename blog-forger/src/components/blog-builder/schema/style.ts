/**
 * Settings every block has. Looks are not here: they are styles per named part
 * (see backend/src/render/style), edited in the Style tab.
 */
import type { FieldDef } from "./fields";

export const VISIBILITY_FIELDS: FieldDef[] = [
  { key: "hidden", label: "Hide this block", control: "switch", group: "Visibility" },
  { key: "hideOnCategory", label: "Hide on category pages", control: "switch", group: "Visibility" },
];
