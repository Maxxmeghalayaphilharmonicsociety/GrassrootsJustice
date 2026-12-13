# GrassrootsJustice: current state (2026-12-13)

Hand-off note so a new session can pick up from here. Snapshot of `main` at
`2614514` ("Add Manipuri ... (#3)").

## What is live

- Site: https://grassrootsjustice.vercel.app (page claims canonical
  grassrootsjustice.org). Vercel deploys `main` automatically.
- Vercel status on `main` at 2614514: **success** (2026-12-12 21:53 UTC).
  I could not load the live URL from this container (host blocked), so the
  live page itself was not checked by eye.
- Content: one-page campaign site for the PIL / demand on ADC funding in
  Meghalaya. Leads with "Our demand" (demand to the State Government first,
  PIL as last resort). Hero is a hand-drawn tree (static WebP in `assets/`)
  with a JS label overlay.
- Language menu (globe icon): English (default), Khasi, Hindi, Bengali,
  Manipuri (Latin script). The "full case" accordion stays in English.

## Repo layout

```
index.html        Whole site: Vite-bundled single file (~520 KB), inline CSS + JS
assets/           tree-{dry,bloom}-{wide,narrow}.webp  (hero art)
lang/i18n.js      Switcher; swaps text by data-i18n attributes; GJT(key, english) for script text
lang/{kha,hi,bn,mni}.js   Translation tables
docs/             This file
```

There is no build step on `main`. Edit `index.html` and `lang/*.js` directly.
The JS config lives inside the inline module script as an object
`P={upiId,payeeName,live:!1,raised,goal,...}`.

## Merged PRs

- #1 Fact-checked site that leads with the demand and the PIL (merged 2026-12-12)
- #2 Language switcher: English, Khasi, Hindi, Bengali (merged 2026-12-12)
- #3 Manipuri (Meiteilon, Latin script) in the language menu (merged 2026-12-12)

## Open PRs

None as of 2026-12-13 12:30 UTC.

## Remote branches

- `main`: live site.
- `site-factcheck-and-demand`, `language-switcher`, `manipuri`: heads of
  PRs #1 to #3. Squash-merged, so GitHub shows them "ahead" but nothing on them
  is missing from `main`. Safe to delete later.
- `claude/dreamy-noether-jn0efo`: **unmerged**, 5 commits from 2026-12-08. An
  earlier Vite source-tree rebuild (src/, package.json, UPI QR code, map
  data, tests, GitHub Pages deploy workflow, docs/research-fact-check.md).
  Superseded by PR #1's single-file design, which was adopted instead. Keep for
  reference (its `src/upi.js` and tests may be useful when donations go live);
  do not merge as is, it would overwrite the current site.
- `wip/current-state-2026-12-13`: this note.

## Other work in progress (not on GitHub as branches I could see)

- "Fact-check and strengthen PIL campaign site": active in another thread.
  No open branch or PR from it at time of writing.
- "Use hand-drawn tree art on site": reported review-ready. The hand-drawn
  tree is already on `main` via PR #1 (commit a02d6dd). Any further changes
  from that thread were not on GitHub as of this note.

## Waiting on whom

| Item | Waiting on |
|---|---|
| Khasi translation (`lang/kha.js`): unreviewed machine/Claude draft | Native Khasi speaker |
| Manipuri translation (`lang/mni.js`): unreviewed Claude draft | Native Meitei speaker |
| Hindi and Bengali legal terms | A lawyer's check |
| Real UPI ID, payee name, amount raised, ledger | The campaign owner |
| PIL filing / co-petitioner confirmation | The campaign owner |

Review sheet for translations: project file
`translations/site-translations-review.csv` (lives in the Claude project
files, not in this repo).

## Known issues and cautions

- Donations are off: `live:!1` hides the QR code and pay link. The UPI ID
  in the config (`grassrootsjustice.legalfund@sbi`) is an **unverified
  placeholder**. Do not set `live` to true until a real, verified ID is given.
  The raised-amount meter is hidden.
- "Full case" accordion is English only in every language.
- Facts still unverified (keep hedged on the site): ADC budgets Rs 733 Cr,
  KHADC Rs 85.50 Cr, KHADC rejecting the package, the 2004 chairman.
- Verified: Act No. 4 of 2012 s.3(1) requires the State Finance Commission
  within one year then every five years, but ADC review is "as the State
  Government may deem it necessary"; s.3(1)(a) says nothing on honorariums.
  The SFC was not constituted as of Nov 2023. The 14 Feb 2026 minutes are an
  unsigned petitioner record.
- Google Translate's endpoint rate-blocks the Claude cloud container, so new
  translations there have to be written by hand or supplied.
- Never publish the private personal note to the co-petitioner.

## How to run or preview

No install needed. From the repo root:

```
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` straight from disk mostly works, but the language files
load more reliably over http. Pick a language from the globe menu to test
translations. Every push to `main` redeploys on Vercel; a branch push gives a
Vercel preview URL on its commit status.

## What I could not verify

- The live page content (vercel.app is blocked from this container); I relied
  on Vercel's "success" status for commit 2614514.
- Whether other threads have unpushed local work.
- Translation quality in any language.
