"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

/**
 * Small touches of feedback for the whole site (design v3), in one place:
 *  - Every file download (a link with a `download` attribute: the CVs) shows
 *    a short toast, "Downloading “CV for industry jobs” (PDF).", so a tap that
 *    starts a silent download still visibly did something.
 *  - Buttons and pill links give a very short vibration when pressed on
 *    phones that support it (a light "tap" feel). Never with reduced motion.
 * Listening on the document means no button needs extra code.
 */
export function Feedback() {
  const t = useTranslations("cv");
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[download]");
      if (!(link instanceof HTMLAnchorElement)) return;
      // The visible label of the link (innerText skips labels hidden by CSS,
      // such as the short phone label), and the file type from its address.
      const name = (link.innerText ?? "").replace(/\s+/g, " ").trim();
      const type = (link.pathname.split(".").pop() ?? "").toUpperCase();
      if (!name || !type) return;
      setMessage(t("downloading", { name, type }));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMessage(null), 3200);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || reduce.matches) return;
      if (!(event.target as Element | null)?.closest?.("button, [data-press]")) return;
      navigator.vibrate?.(6);
    };

    document.addEventListener("click", onClick);
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("pointerdown", onPointerDown);
      window.clearTimeout(timer.current);
    };
  }, [t]);

  return (
    // Always in the page, so screen readers announce each new message.
    <div role="status" aria-live="polite">
      {message && (
        <p key={message} className="toast">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12.5l2.6 2.6L16 9.5" />
          </svg>
          {message}
        </p>
      )}
    </div>
  );
}
