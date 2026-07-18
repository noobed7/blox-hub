import type { ReactNode } from "react";
import { cn } from "./cn";
import { styleToCss, styleClassName, type StyleProps } from "./schema/style";

interface StyledBlockProps {
    style?: StyleProps;
    children: ReactNode;
    className?: string;
}

/**
 * Applies the universal per-component Style layer (background, spacing,
 * typography, borders, alignment) around a component's rendered output. On the
 * public site, blocks marked hidden are omitted entirely.
 */
export const StyledBlock = ({ style, children, className }: StyledBlockProps) => {
    if (style?.hidden) return null;

    const css = styleToCss(style);
    const hasStyle = style && Object.keys(css).length > 0;
    const classes = styleClassName(style);

    if (!hasStyle && !classes) {
        return <>{children}</>;
    }

    return (
        <div className={cn(classes, className)} style={css}>
            {children}
        </div>
    );
};
