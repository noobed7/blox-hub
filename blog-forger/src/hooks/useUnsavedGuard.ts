import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export const LEAVE_MESSAGE = "You have unsaved changes. Leave this page and lose them?";

/** Marks the extra history entry that catches the Back button. */
const MARK = "unsavedGuard";

const onGuardEntry = () => Boolean(window.history.state?.[MARK]);

/**
 * Protects unsaved work against reload/close, in-app links and the browser or
 * phone Back button. The app uses BrowserRouter, so there is no useBlocker:
 * while dirty, a copy of the current history entry sits on top, and Back lands
 * on the original (same screen) where we can ask.
 *
 * `leave(go)` asks first when dirty, then runs `go`. `release()` drops the extra
 * entry; await it before navigating right after a save.
 */
export const useUnsavedGuard = (dirty: boolean) => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const releasing = useRef<Promise<void> | null>(null);

  const release = useCallback(() => {
    if (releasing.current) return releasing.current;
    if (!onGuardEntry()) return Promise.resolve();
    releasing.current = new Promise<void>((resolve) => {
      window.addEventListener(
        "popstate",
        () => {
          releasing.current = null;
          resolve();
        },
        { once: true }
      );
      window.history.back();
    });
    return releasing.current;
  }, []);

  const leave = useCallback(
    async (go: () => void) => {
      if (dirty && !window.confirm(LEAVE_MESSAGE)) return;
      await release();
      go();
    },
    [dirty, release]
  );

  useEffect(() => {
    if (!dirty) {
      void release();
      return;
    }
    // Until our extra entry is there, a Back step is not the visitor's.
    let armed = false;
    let stale = false;
    const arm = () => {
      if (stale) return;
      // Dirty again before an earlier release finished: wait for it.
      if (releasing.current) {
        void releasing.current.then(arm);
        return;
      }
      armed = true;
      if (onGuardEntry()) return;
      const state = window.history.state ?? {};
      window.history.pushState(
        { ...state, idx: (state.idx ?? 0) + 1, [MARK]: true },
        ""
      );
    };
    arm();

    let left = false;
    const onPopState = () => {
      if (!armed || left || releasing.current || onGuardEntry()) return;
      if (window.confirm(LEAVE_MESSAGE)) {
        left = true;
        window.history.back();
      } else {
        arm();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (!anchor || anchor.getAttribute("target") === "_blank") return;
      // Links of the page being built are only pictures of links.
      if (anchor.closest("[data-bf-preview]")) {
        e.preventDefault();
        return;
      }
      const href = anchor.getAttribute("href") ?? "";
      if (!href.startsWith("/")) return;
      e.preventDefault();
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.stopPropagation();
        return;
      }
      // The link's own handlers still run (closing the menu); navigate here,
      // after the extra entry is gone.
      void release().then(() => navigate(href));
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      stale = true;
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
    // The address can change while dirty (a new page gets its id on saving);
    // the extra entry has to be added for the new one.
  }, [dirty, release, navigate, pathname, search]);

  return { leave, release };
};
