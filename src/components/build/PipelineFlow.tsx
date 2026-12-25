"use client";

import { useRef } from "react";
import { useInView } from "@/hooks/useInView";
import styles from "./PipelineFlow.module.css";

export type PipelineStep = { id: string; name: string; text: string };

// The compact "how I build with AI" pipeline on the home page: six boxes in
// one row on wide screens (one column on phones), joined by lines with small
// dots flowing from one step to the next. CSS draws and moves the dots; this
// component only pauses them while the pipeline is off screen. With "reduce
// motion" the dots stand still. The full 12-step diagram is on /ai-projects.
export function PipelineFlow({ steps, label }: { steps: PipelineStep[]; label: string }) {
  const list = useRef<HTMLOListElement>(null);
  const onScreen = useInView(list, 0);
  return (
    <ol ref={list} className={`${styles.flow} ${onScreen ? "" : styles.paused}`} aria-label={label}>
      {steps.map((step, i) => (
        <li key={step.id} className={styles.step}>
          {/* Step number, decorative: the list itself is numbered for screen readers. */}
          <span className={styles.number} aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className={styles.name}>{step.name}</span>
          <span className={styles.text}>{step.text}</span>
        </li>
      ))}
    </ol>
  );
}
