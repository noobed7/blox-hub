import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { styleToCss, styleClassName, type StyleProps } from "./schema/style";

interface StyledBlockProps {
  style?: StyleProps;
  children: ReactNode;
  className?: string;
}

/**
 * Applies the universal per-component Style layer (background, spacing,
 * typography, borders, alignment, visibility) around any component's rendered
 * output. Hidden blocks are dimmed in the builder; the full-screen preview
 * filters them out entirely.
 */
export const StyledBlock = ({ style, children, className }: StyledBlockProps) => {
  const css = styleToCss(style);
  const hasStyle = style && Object.keys(css).length > 0;
  const classes = styleClassName(style);

  if (!hasStyle && !classes && !style?.hidden) {
    return <>{children}</>;
  }

  return (
    <div
      className={cn(classes, style?.hidden && "opacity-40", className)}
      style={css}
      data-hidden={style?.hidden ? "true" : undefined}
    >
      {children}
    </div>
  );
};
