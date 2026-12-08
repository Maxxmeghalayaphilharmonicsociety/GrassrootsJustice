# Grassroots Justice

Campaign site for the citizen PIL to enforce the Meghalaya State Finance Commission Act, 2012.

## Run it

```bash
npm install
npm run dev      # local dev server at http://localhost:5173
npm test         # unit tests for the UPI payment link logic
npm run build    # static site in dist/
```

## Before taking real contributions

Edit `src/config.js`:

- `upiId` and `payeeName`: the fund's verified UPI ID and the exact name UPI apps show for it.
- `live: true`: removes the test-mode notice and turns on the "Pay with a UPI app" button.
- `raised` and `goal`: Phase 1 progress shown on the meter.

The QR code is generated in the browser by [`qrcode`](https://www.npmjs.com/package/qrcode) from a standard
`upi://pay` link (payee, name, amount, INR, note), so any UPI app can scan it.

## Deploy

`.github/workflows/deploy.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`.
Turn it on in the repository's Settings → Pages → Source: **GitHub Actions**. To use grassrootsjustice.org,
add the domain on the same page and point the domain's DNS at GitHub Pages.

## Stack

- [Vite](https://vite.dev) for the dev server and build
- [qrcode](https://www.npmjs.com/package/qrcode) for UPI QR codes
- [Archivo](https://fonts.google.com/specimen/Archivo) variable font, self-hosted through Fontsource
- [Vitest](https://vitest.dev) for tests
