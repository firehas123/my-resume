"use client";

import { Fragment, useSyncExternalStore } from "react";
import styles from "./Hero.module.css";

// The hero's status line ("Working student at Zertificon · M.Sc. AI at FAU").
// The page is built once and then served as a static file, so the server can
// only pick the line that is true on the day of the build. This small client
// part checks today's date (German time) in the browser and switches to the
// `after` line from `switchOn` ("YYYY-MM-DD") onward, even without a rebuild.

/** Today as "YYYY-MM-DD" in Germany (where the job is). */
function todayInGermany(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// The date does not change while the page is open in any way that matters,
// so there is nothing to subscribe to.
const subscribe = () => () => {};

type Props = { before: string[]; after: string[]; switchOn: string | null; switchedAtBuild: boolean };

export function StatusLine({ before, after, switchOn, switchedAtBuild }: Props) {
  // Server (and the first browser render): the build-time answer, so the
  // HTML matches. Right after that, the browser's own date decides.
  const switched = useSyncExternalStore(
    subscribe,
    () => (switchOn ? todayInGermany() >= switchOn : false),
    () => switchedAtBuild,
  );
  const parts = switched ? after : before;
  return (
    <p className={styles.status}>
      <span className={styles.statusDot} aria-hidden="true" />
      {/* Each part is kept together where it fits; a narrow screen wraps
          after the "·". The space between parts sits outside them so the
          line can break there. */}
      <span>
        {parts.map((part, i) => (
          <Fragment key={part}>
            {i > 0 && " "}
            <span className={styles.statusPart}>
              {part}
              {i < parts.length - 1 && " ·"}
            </span>
          </Fragment>
        ))}
      </span>
    </p>
  );
}
