"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * True while the element is (at least `threshold` of it) on screen. Used to
 * start clips and animations only when they can be seen, and to pause them
 * again off screen.
 */
export function useInView(ref: RefObject<Element | null>, threshold = 0.4): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return inView;
}
