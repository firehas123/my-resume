"use client";

import HCaptcha from "@hcaptcha/react-hcaptcha";

// The hCaptcha widget on its own, so ContactForm can load it lazily (next/dynamic).
// hCaptcha weighs about 1 MB (its script, its frame and its checker), so the
// contact page only fetches it once the visitor starts using the form.

export type CaptchaWidgetProps = {
  sitekey: string;
  theme: "light" | "dark";
  compact: boolean;
  locale: string;
  onVerify: (token: string) => void;
  /** The answer expired or the widget failed: the visitor has to check again. */
  onReset: () => void;
};

export default function CaptchaWidget({ sitekey, theme, compact, locale, onVerify, onReset }: CaptchaWidgetProps) {
  return (
    <HCaptcha
      size={compact ? "compact" : "normal"}
      sitekey={sitekey}
      reCaptchaCompat={false}
      theme={theme}
      // The check speaks the page's language.
      languageOverride={locale}
      onVerify={onVerify}
      onExpire={onReset}
      onError={onReset}
    />
  );
}
