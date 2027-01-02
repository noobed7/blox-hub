"use client";

import { useLayoutEffect, useRef, type HTMLAttributes } from "react";
import { FLOW_CSS, flowColumns } from "./style/flow";

/**
 * The two-column box with "Use the space under the shorter column" on. It
 * measures after React has taken over the page, so the server and the browser
 * render the same markup, and again on every visit without a full reload.
 */
export function FlowColumns(props: HTMLAttributes<HTMLDivElement>) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => flowColumns(ref.current), []);
    return (
        <>
            <style dangerouslySetInnerHTML={{ __html: FLOW_CSS }} />
            <div ref={ref} {...props} />
        </>
    );
}
