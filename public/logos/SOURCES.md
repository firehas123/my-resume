# Company logo sources

Each logo was downloaded from the company's own official website on 2026-10-06.
None was redrawn, traced, recoloured, generated or reshaped. Since 25 Dec 2026 the site
shows them in their original brand colours in a slowly rolling strip, with no chip or
box behind them. In the dark theme a company's official logo for dark backgrounds is
used where the normal one cannot be read on black (`logoDark` in `profile.json`).

| File | Company | Source (official site) | Notes |
| --- | --- | --- | --- |
| `zertificon.svg` | Zertificon Solutions GmbH | https://www.zertificon.com/wp-content/themes/zertificon/dist/images/zertificon-logo.svg (header logo of https://www.zertificon.com/) | Official SVG, unchanged. Includes the company's "securing digital business" claim and ®, as published. |
| `careem.png` | Careem | https://careem-public-web-media.media.careem.com/careem_logo_new_d94ce334cf_00d335976f.webp (header logo of https://www.careem.com/) | Served as a transparent PNG despite the `.webp` name. Byte-for-byte identical copy, saved with the correct extension. No official SVG was published on the site. |
| `i2c.svg` | i2c Inc. | https://static-cdn.i2cinc.com/wp-content/themes/i2cinc/assets/images/i2c_logo.svg (header logo of https://www.i2cinc.com/) | Official SVG, unchanged. |
| `careem-on-dark.png` | Careem (dark theme) | https://blog.careem.com/images/careem-logo.png (Careem's official blog, blog.careem.com), downloaded 2026-12-25 | The bright green Careem logo, unchanged except scaled down from 5781 px to 600 px wide (same proportions and colours). |
| `infotech-on-dark.png` | InfoTech (dark theme) | https://infotechgroup.com/wp-content/uploads/2021/05/InfoTech-white-green-logo.webp (header logo of https://infotechgroup.com/) | The white-and-green logo made for dark backgrounds. Converted losslessly from WebP to PNG and trimmed of empty transparent margin only. Restored from the site's history (it was `infotech.png` until 24 Dec 2026). |
| `infotech-on-light.png` | InfoTech (Private) Limited, Lahore (InfoTech Group) | https://infotechgroup.com/wp-content/uploads/2021/05/InfoTech-logo-02-09.png (the logo for light backgrounds on https://infotechgroup.com/), downloaded 2026-12-24 | Trimmed of empty transparent margin only. Logo pixels, colours (navy and green), shape and proportions are unchanged. Replaces the earlier white-and-green header logo (`infotech.png`), which cannot be read on a light chip. |

How InfoTech was identified: the CV names "InfoTech Private Limited, Lahore". InfoTech
(Private) Limited, trading as InfoTech Group (est. 1995, software and systems
integration), has its head office at 12-N Gulberg II, Lahore, and its official site is
infotechgroup.com. If this is not the right company, delete `infotech-on-light.png` and the
strip falls back to the name as text.

Checked again on 2026-10-07: infotechgroup.com still shows this logo in its header
(also `InfoTech-logo-02-09.png` for the light header). A newer logo was reported on
LinkedIn, but LinkedIn could not be read without signing in, so the logo was not
changed. To update it, take the file from the company's official site or brand pack.

i2c publishes no logo for dark backgrounds (checked www.i2cinc.com header, footer,
newsroom and about pages on 2026-12-25; every page uses the same navy-and-orange
`i2c_logo.svg`). Its navy "2" cannot be read on black, so in the dark theme the strip
shows the name "i2c Inc" as text instead of a changed logo. If an official light
version turns up, save it as `i2c-on-dark.svg` and set `"logoDark": "i2c-on-dark"`.
