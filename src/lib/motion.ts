// The site's shared motion timings for JavaScript animations (Motion, canvas).
// These mirror the CSS variables in src/app/globals.css (--dur-quick,
// --dur-standard, --dur-slow, --ease-out); change both together.

export const DURATION = {
  quick: 0.22, // seconds
  standard: 0.42,
  slow: 0.7,
} as const;

/** Expo-out: fast start, long gentle settle (design v3). Same curve as --ease-out. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
