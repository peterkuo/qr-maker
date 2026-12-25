# QR Maker

Live app: https://peterkuo.github.io/qr-maker/

Public directory: https://peterkuo.github.io/webApps/

A 100% local, static QR code generator for phones, tablets, and desktops. Generates permanent, non-expiring QR codes with zero redirects, zero tracking, vector SVG, and high-resolution PNG.

## Features
- **True static codes**: Encodes URLs, UTF-8 text, Wi-Fi credentials, vCard 3.0 contacts, and phone/email links directly into the QR matrix — no short-link proxy, no 7-day expiration.
- **100% local & private**: Everything runs inside your browser. Wi-Fi passwords, contact details, and uploaded center logos never leave your device and are never saved to storage.
- **Print-ready export**: Vector SVG (optimized path geometry) and pixel-aligned PNG (`512`, `1024`, `2048 px`), plus one-click Copy Image.
- **Scan-safety guards**: Enforces a standard 4-module Quiet Zone, supports L/M/Q/H error correction, auto-locks to `H (30%)` when a center text/logo mark is used, and warns on low or inverted color contrast.
- **18 languages & offline single-file HTML**: Press `Ctrl+S` / `⌘S` or use the Help (`?`) dialog to save a standalone `offline.html` copy.

## Platforms & Offline Use
- **Browser**: Checks for updates automatically when opened online; works offline once cached.
- **Home Screen (iOS Safari / Android Chrome)**: Add to Home Screen for standalone use. Installed copies update manually from `?` → *Check for updates and install*.
- **Offline HTML**: Self-contained single file with fixed version and no network dependencies.

## Privacy & Analytics
- No accounts, no backend, no uploads, and no tracking of QR content.
- Online page views on the official GitHub Pages URL are counted once per visit via GoatCounter without URL parameters or user data. Offline and local copies send no analytics.

## Development
```sh
node tools/prepare-preview.mjs
node tools/preview.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
```

## License & Author
I write under the pen name **TaiOne**, which sounds like Taiwan.

Released under the [MIT License](./LICENSE). Includes `@paulmillr/qr` 0.3.0 (MIT License, Copyright (c) 2023 Paul Miller) in `qr-core.js`; see [docs/RIGHTS.md](./docs/RIGHTS.md).
