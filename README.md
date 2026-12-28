# BMNR NAV / mNAV Tracker

Live site: **https://capeag.github.io/bmnr-nav-tracker/**

A static dashboard (plain HTML/CSS/JS + Chart.js from a CDN, no build step) that tracks the NAV, NAV per share and
mNAV of **Bitmine Immersion Technologies (NYSE: BMNR)** using:

* **Live BMNR and ORBS quotes**, fetched in the browser from CNBC's quote service on load and every 60 s
  (incl. pre-market / after-hours), with `data/prices.json` (GitHub Action) as the fallback — see [Price sources](#price-sources).
* **Live ETH & BTC prices**, fetched in the browser from the free CoinGecko API on load and every 60 s.
* **Weekly holdings** from Bitmine's Monday-morning holdings releases, transcribed into `data/releases.json`; the
  week-by-week history (`data/history.json`) and latest balance sheet (`data/holdings.json`) are generated from it.

**Charts** (time range 1M / 3M / 6M / YTD / 1Y / All, applied to every chart): mNAV over time (with a 1.0× line);
NAV/share and BMNR close; estimated vs official shares outstanding with ETH held; **ETH per share** (reported ETH ÷ v3
estimated shares, official 10-Q weeks marked, week-over-week % bars); and the weekly accretion check ($ NAV/share and
ETH per 1,000 shares). Raw data tables sit under a **Show data ▸** toggle (collapsed by default); the backtest and the
methodology/notes sections are collapsed by default too. Explanatory notes for each chart/table live in
"Assumptions, methodology & notes" at the bottom so the cards stay clean. The layout is fluid up to 1760 px (cards and
charts in 2–3 columns on wide screens, one column on phones); wide tables scroll horizontally.

Every figure is rebuilt from Bitmine's own weekly releases and SEC filings since it became an ETH treasury (first
disclosed holding Jul 14, 2025; see "History back to the DAT start"): weekly inputs in
`data/releases.json`, official share counts / ATM sales / cash-flow figures from the 10-Qs in `data/checkpoints.json`.
The share-count model is **backtested out-of-sample** against every official count in 2026 (`data/backtest.json`,
"Model accuracy / backtest" section on the site).

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `assets/style.css`, `assets/app.js` | The page. |
| `assets/calc.js` | NAV / mNAV / valuation formulas (shared by the page and the build script). |
| `data/releases.json` | **Official weekly inputs**, one entry per Bitmine holdings release since Jul 14, 2025 (ETH, ETH acquired, release ETH price, staked ETH, stated 7-day yield or CESR, BTC, cash (& marketable securities), Eightco and Beast stakes, buybacks, RSU/acquisition shares, disclosed investments (`investments_usd`), disclosed non-common proceeds, 8-K / X links). Also the disclosed cumulative buyback total. |
| `data/checkpoints.json` | **Official share counts** (10-Q balance sheets and cover pages) with links, ATM sales disclosed between them, and the 10-Q cash-flow figures used for the backtest and the cash-source analysis. |
| `data/dividends.json` | Common cash dividends and the BMNP preferred payment schedule (dates, per-share amounts, sources). Used for NAV liabilities and for actual BMNP cash paid in the share model. |
| `data/backtest.json` | **Generated** out-of-sample backtest (models v1, v2, v3, v3 walk-forward + sensitivity variants) per interval, the 10-Q ETH price per quarter (`eth_price`), plus component diagnostics. |
| `data/cesr.json` | **CESR check**: daily CESR® (Composite Ether Staking Rate: mean annualized yield of all eligible Ethereum validators, consensus rewards + priority fees; administered by Quatrefoil Data Services, calculated by CoinDesk Indices) since Jul 1, 2025, from the public file behind quatrefoildata.com's chart (`https://cdn.quatrefoildata.com/cesr/data.json`, no key), with fetch time. Written by `scripts/fetch-cesr.mjs`; the build averages it over each release window. |
| `data/weekly-prices.json` | Frozen market data per week (avg ETH, BTC close, BMNR avg/min/max/close) so past weeks don't drift. |
| `data/intraday-prices.json` | Frozen Yahoo 5-minute regular-hours bars (9:30 AM–4:00 PM ET only): BMNR bar low/high, ETH/BTC bar midpoint, ORBS bar close. Used for the hero card's previous-week, 4-week and 12-week intraday mNAV ranges. Refreshed for each new week by `scripts/build-history.mjs` (Yahoo keeps 5-minute bars for 60 days; cached days are never refetched unless `--refetch`). |
| `data/daily-prices.json` | Frozen daily BMNR and ORBS regular-session closes plus ETH and BTC at 4:00 PM ET — fallback for range days with no cached 5-minute bars. Written by `scripts/build-history.mjs`. |
| `data/history.json` | **Generated** week-by-week reconstruction (shares, flows, NAV set, mNAV, weekly `accretion`). Don't edit by hand. |
| `data/holdings.json` | Latest balance sheet (generated fields) + assumptions (`assumptions.share_estimation` = model v3 parameters with sources; ORBS share count). |
| `data/valuation.json` | **Bear / Base / Bull valuation inputs**, each with sources and a rationale; `derived` (staked share, trailing 4/13/26-week yields, staked-ETH trajectory) is refreshed by the weekly build. |
| `data/prices.json` | Latest BMNR / ORBS (+ ETH, BTC) quotes, written by the Action — the fallback when the live CNBC / CoinGecko fetches fail. |
| `scripts/model.mjs` | The share-count estimator (weekly cash shortfall → share-funded amount → issuance, capped surplus carry-forward, roll-forward from an official count). |
| `data/onchain-wallets.json` / `data/onchain-check.json` | Bitmine-attributed wallets (with evidence) and the weekly wallet-based ETH-price cross-check written by `scripts/onchain-check.mjs`. |
| `data/onchain-purchases.json` | Bitmine-linked on-chain ETH receipts posted by trackers (Lookonchain etc.) — cross-check only, see below. |
| `test/`, `package.json` | `npm test`: unit tests for `calc.js` / `model.mjs`, build and reconciliation checks (see Tests). |
| `scripts/build-history.mjs` | Rebuilds `history.json` (incl. the weekly accretion check and frozen intraday regular-hours mNAV ranges), `backtest.json`, `holdings.json`, `valuation.json → derived`, `daily-prices.json` and `intraday-prices.json` from `releases.json` + `checkpoints.json` + `dividends.json`. |
| `scripts/add-week.mjs` | Appends one release to `releases.json` and runs the build. |
| `scripts/fetch-prices.mjs` | Price fetcher used by the Action (backup feed). |
| `.github/workflows/prices.yml` | Cron every 15 min 13:00–21:59 UTC Mon–Fri (+ hourly pre/after-hours) and manual dispatch; commits only when prices changed. |

## Price sources

| Asset | 1st: live in the browser (on load + every 60 s) | 2nd: `data/prices.json` | 3rd |
| --- | --- | --- | --- |
| BMNR, ORBS (Eightco stock) | CNBC quote service, one request for both symbols: `https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=BMNR%7CORBS&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json` (symbols separated by `\|` = `%7C`; sends `access-control-allow-origin: *`) | written by the GitHub Action (Yahoo chart endpoint → Stooq) | last holdings release's reference price |
| ETH, BTC | CoinGecko `simple/price` | same file | same |

* **Which BMNR price is used.** CNBC returns the regular-session `last` / `last_time` and, with `exthrs=1`, an
  `ExtendedMktQuote` (`PRE_MKT` / `POST_MKT`) with its own `last` / `last_time`. The page uses whichever is more recent:
  during regular hours that's the regular last; before the open the pre-market price, after the close the after-hours
  price (labelled "pre-market" / "after-hours", with the regular close shown underneath). NAV/mNAV, market cap and the
  valuation use that price. **ORBS always uses its regular-session price** (thin after-hours trading on a sub-$1 stock;
  Bitmine's releases value the stake at the close); `fetch-prices.mjs` records extended-hours prices for BMNR only. The change % is vs. CNBC's previous close. Numbers are parsed with commas stripped.
* **Label.** e.g. "BMNR $21.05 · +0.48% · 9:55 AM ET · CNBC" (date added when the quote isn't from today); the header
  says "BMNR/ORBS live (CNBC)" or "BMNR/ORBS saved (prices.json …ago)", and the footer lists every price's time and source.
* **Fallback.** Any CNBC failure (network, timeout after 10 s, HTTP error, CORS, unexpected format, no BMNR quote) silently
  switches to `data/prices.json` (newer of the Pages copy and the raw GitHub copy) with its own timestamp and an amber
  status dot; the next 60 s poll tries CNBC again. ETH/BTC fall back the same way when CoinGecko fails.
* **Refresh.** Every 60 s while the tab is visible (paused when `document.hidden`, immediate refresh on return if a
  poll was missed): CNBC + CoinGecko, plus `prices.json` every 5th tick (every tick while CNBC is down). Only the
  price-dependent cards/tables are re-rendered (KPIs, NAV, holdings, valuation); the history charts are untouched, so no flicker.
* **GitHub Action backup.** `.github/workflows/prices.yml` still writes `data/prices.json`, but GitHub's cron runs late or
  gets skipped, so it is only the fallback now.
* **No Yahoo in the browser.** Yahoo Finance's endpoints send no CORS header (and rate-limit with 429), and Stooq's CSV
  has no CORS header either, so they can only be used server-side (the Action).

## NAV formulas

* Full NAV (gross) = ETH×ETHUSD + BTC×BTCUSD + cash & marketable securities + Eightco stake (100,655,143 ORBS shares × price) + Beast stake ($186.0M filed carrying value: $180.0M cash + $6.0M capitalized costs; the releases' $180M is the cash part) + other assets from the latest filing (from Aug 30, 2026: $8.347M other cost-method investments + $1.615M other digital assets, 10-K). Rule: any balance-sheet asset the weekly releases don't cover is added at its filed carrying value until the next filing; goodwill/intangibles (MAVAN, valued separately) and operating assets are not.
* **NAV net of preferred** = Full NAV − BMNP liquidation preference ($350M = 3.5M × $100) − debt (none disclosed) − filed balance-sheet liabilities (latest balance sheet on/before each week, with the CVI warrant liability revalued at that BMNR price; $33.737M filed from Aug 30, 2026; see below) − declared unpaid common cash dividends − unpaid accumulated BMNP Regular Dividends (daily 30/360 accrual; see Dividends). This is the headline NAV/share and mNAV (top cards, highlighted row, history and charts from Jun 10, 2026).
* Crypto/Cash NAV = ETH + BTC + cash; ETH-only NAV = ETH
* EV ÷ NAV ex cash = (BMNR price × per-share basis + preferred + debt − cash) ÷ (Full NAV − cash); no per-share figure
* **Per-share basis** = estimated shares outstanding + in-the-money equity-classified warrants by the treasury-stock method at that
  BMNR price (Σ count × (1 − strike ÷ price), `holdings.json → warrants_tsm_schedule`, counts from the latest filing on/before
  each week). NAV/share = NAV ÷ per-share basis; mNAV = BMNR price ÷ NAV/share (= price × per-share basis ÷ NAV). Used for every
  per-share figure (history, live cards, EV multiple, Bear/Base/Bull per share, intraday mNAV ranges, valued at each bar's price).
  The share-count model, the backtest and ETH/share stay on basic shares.
* NAV/share, fully diluted (TSM, sensitivity) = NAV net of preferred ÷ (per-share basis + TSM shares from in-the-money options in `holdings.json → dilutive`)
* NAV/share range (NAV & mNAV card) = live NAV net of preferred ÷ share-count high/low estimate; the live mNAV share-count range is shown on the same card (not on the hero mNAV figure). The NAV/share chart shades the same weekly range.
* Previous-week mNAV range (hero card; last-4-week and last-12-week ranges are also kept in `history.json`) = lowest and highest intraday mNAV during US regular trading hours (9:30 AM–4:00 PM ET; pre-market and after-hours excluded) in the last completed snapshot week (previous as-of + 1 through the latest as-of) and in the last four and twelve snapshot weeks. Each Yahoo Finance 5-minute regular-hours bar (`includePrePost=false`, and bars outside 9:30–16:00 ET are dropped) contributes BMNR bar low ÷ net NAV/share and BMNR bar high ÷ net NAV/share, where NAV uses ETH and BTC at the same bar's midpoint (high+low)/2 and ORBS at that bar's close (else its latest earlier regular-hours bar that day, else its daily close), on the holdings and point-estimate shares from the snapshot whose as-of week contains that day, net of the $350M BMNP preferred (`data/intraday-prices.json`). Days with no cached 5-minute bars (before Sep 21, 2026: Yahoo keeps 5-minute bars for 60 days) fall back to the BMNR regular-session close ÷ net NAV/share with ETH and BTC at 4:00 PM ET (`data/daily-prices.json`); each range records `basis` (intraday / daily_close / mixed), and its low/high date and ET time. These ranges are frozen in `history.json → mnav_daily_ranges` / `mnav_weekly_ranges` by the weekly build and do not change with live prices.

**BMNP preferred** ([Certificate of Designations, 8-K Jun 10, 2026, Ex. 3.1](https://www.sec.gov/Archives/edgar/data/1829311/000149315226028140/ex3-1.htm)):
9.50% Series A Perpetual Preferred, 3,500,000 shares sold at $80 (net $273.8M). The liquidation preference is the $100
Stated Amount and stays fixed at $100 until Bitmine executes any follow-on sale of Series A shares (none on EDGAR); after
that it resets daily to the greatest of $100, the last sale price (if Bitmine sold in the prior 10 trading days) and the
10-day average price. Optional redemption (Bitmine's choice): 110% of $100 ($385M) until Dec 10, 2027, 105% until
Jun 10, 2029, then 100%, plus accrued dividends. The $350M stated amount is deducted once; unpaid accumulated Regular
Dividends are deducted separately (below). Dividends are cumulative, paid weekly in arrears every Friday, or the next
Business Day if Friday is not a Business Day.

**Dividends** (`data/dividends.json`):

* **Common cash dividends.** Deducted as a liability from the declaration date until (but not including) the payable date.
  After payment the release's cash already reflects it, so the liability is dropped and is never counted twice. The only
  common dividends since the DAT start (Jul 14, 2025) are two $0.01/share payments: declared Nov 21, 2025 (Board approved
  Nov 19), record Dec 8, payable Dec 29, 2025, on 425,841,924 shares = $4,258,419.24
  ([FY2025 earnings 8-K, Ex. 99.1](https://www.sec.gov/Archives/edgar/data/1829311/000149315225024555/ex99-1.htm);
  [10-Q Nov 30, 2025](https://www.sec.gov/Archives/edgar/data/1829311/000149315226002084/form10-q.htm) subsequent events);
  and declared Nov 25, 2026, record Dec 8, payable Dec 29, 2026
  ([8-K / Ex. 99.1 Nov 25, 2026](https://www.sec.gov/Archives/edgar/data/1829311/000149315226054131/ex99-1.htm)).
  The 2026 record-date share count has not been filed; the model uses that week's estimated outstanding shares
  (626,451,021 official on Nov 4, 2026, still the Dec 6 estimate) until a filing gives the count.
* **BMNP preferred dividends.** Accrue daily at 9.50% per annum on the $100 Stated Amount, 360-day year of twelve 30-day
  months (US 30/360 / NASD), from the later of issuance (Jun 10, 2026) or the last payment date on or before the snapshot,
  to the snapshot date — unpaid accumulated Regular Dividends under the CoD (liquidation preference = stated amount plus
  accumulated unpaid Regular Dividends). After the last disclosed payment the model keeps accruing at the same rate until
  the next declaration. Declared future installments are not added in full (that would double-count the same period).
  The cash model charges the actual installment paid in the week (payable in (prior as-of, this as-of]), not a flat
  $646,450/week; operating cash opex stays separate. The schedule (41 payments through Mar 26, 2027) is taken from the
  Jun 12, Jun 18, Jun 22, Aug 14 and Dec 7, 2026 8-Ks. Div #3 (pay Jul 6, 2026, $0.2639/share) is reconstructed from the
  CoD Friday-or-next-business-day rule (Jul 3, 2026 was Independence Day observed) and is flagged; it is required for the
  FY2026 10-K preferred dividends paid ($7,296K) to match installments #1–#11.
  When a weekly release reports BMNP shares repurchased, the cash paid (`bmnp_repurchase_usd`) is a cash use in the share-count model, and the liquidation preference deducted from NAV falls by $100 × shares repurchased from that week's as-of date (repurchased preferred treated as retired). The Dec 21, 2026 release reported 10,276 BMNP shares bought at an average $94.51 ($971,217), so the preference was $348,972,400 from Dec 20, 2026. The Dec 28, 2026 release reported 2,266 more BMNP shares bought at an average $96.38 ($218,387), so the preference is $348,745,800 from Dec 27, 2026 (12,542 shares repurchased in total). Dividend accrual still uses the issued 3,500,000-share count; the difference is about $271 a day.

**Liabilities**: every weekly snapshot deducts total liabilities from the latest filed balance sheet on or before it, held at the filed value until the next filing (`holdings.json → book_values.history`, then `book_values.liabilities`). The table shows filed totals; the CVI warrant line in each is replaced by the weekly Black-Scholes value (see Warrants):

| Snapshots | Liabilities | Balance sheet / items |
| --- | --- | --- |
| Jul 14 – Aug 27, 2025 | $5,387,860 | 10-Q May 31, 2025 (pre-pivot) |
| Aug 31 – Sep 21, 2025 | $102.256M | FY2025 10-K: accrued $8.894M, contract $1.067M, deferred tax $92.295M |
| Sep 28 – Nov 23, 2025 | $102.256M + CVI | FY2025 10-K + CVI warrants (issued Sep 22, 2025; filed-basis issuance value $256.827M = $98.615M at Nov 30 + $158.212M Q1 gain; revalued weekly, see below) |
| Nov 30, 2025 | $235.743M | 10-Q: accrued/payables $11.338M, **unsettled ETH trades $125.0M**, contract $0.790M, CVI warrants $98.615M |
| Dec 7, 2025 – Feb 22, 2026 | $110.743M | same 10-Q less the $125M unsettled trades (settled in December) |
| Mar 1 – May 25, 2026 | $36.168M | 10-Q Feb 28, 2026: accrued $13.889M, contract $0.169M, other current $2.291M, lease $1.244M, CVI warrants $18.575M |
| May 31 – Aug 23, 2026 | $30.128M | 10-Q May 31, 2026: accrued $10.230M, other current $1.908M, lease $1.216M, CVI warrants $2.087M, other non-current $14.687M (+ $7.186M other assets: other cost-method investments $5.737M, other digital assets $1.449M) |
| Aug 30, 2026 – now | $33.737M | FY2026 10-K (below) |

* **Unsettled ETH trades** ("trades at month end finalized and recorded but not yet settled", Nov 30, 2025 10-Q): the ETH is
  in the release's holdings and the cash to pay for it is still in the release's cash ($882M; balance-sheet cash $887.7M),
  so the $125M payable is deducted at the Nov 30 snapshot — once. It settled in December (the Feb 28, 2026 10-Q's
  Dec–Feb cash paid for ETH includes it), so later snapshots, whose cash is already lower, don't deduct it again. No other
  balance sheet shows unsettled trades.
* **Warrants**: the share count is common stock only (10-Q/10-K counts), so each warrant class enters NAV/share exactly once.
  * **CVI warrants** (10,435,430, strike $87.50 → $87.49 → $87.48 after anti-dilution adjustments, issued Sep 22, 2025 with the
    registered direct offering, expire Mar 22, 2027, none exercised; liability-classified, `holdings.json → cvi_warrants`):
    deducted as a liability from the first snapshot after issuance (Sep 28, 2025), **revalued every week** (and live on the
    page) with Black-Scholes at that week's BMNR close, term = expiry − as-of date, and the strike / risk-free rate /
    volatility / dividend yield of the filing whose balance-sheet date is closest. Reproduction of the filed values:

    | Filing | Inputs (vol, rate) | Black-Scholes | Filed | Diff |
    | --- | --- | --- | --- | --- |
    | Sep 22, 2025 issuance (Nov 30 inputs, close $55.10) | 120%, 3.54% | $253.6M | $256.8M (derived) | −1.2% |
    | Nov 30, 2025 10-Q (S $33.12) | 120%, 3.54% | $98.90M | $98.615M | +0.3% (+0.05% with the exact term) |
    | Feb 28, 2026 10-Q (S $18.98) | 110%, 3.44% | $18.58M | $18.575M | +0.03% |
    | May 31, 2026 10-Q (May 29 close $19.27; filing printed S $0.02 / K $0.09) | 80%, 3.75% | $2.07M | $2.087M | −0.7% |
    | Aug 31, 2026 10-K (S $25.32) | 75%, 3.97%, 0.04% div | $1.41M | $1.357M | +3.6% with the filing's 0.56-yr term; +1.0% with the exact 0.556 |

    Switching to the next filing's inputs at the midpoint between balance-sheet dates moves the value in one step (largest:
    Apr 19, 2026, Feb → May inputs, vol 110% → 80%, ~$13.6M ≈ 0.1% of NAV). Value at the Nov 22, 2026 snapshot: ~$160.
  * **Strategic Advisor / Placement Agent ($5.40) and Representative ($10.00) warrants** (equity-classified): counted as dilution
    with the treasury-stock method at each week's BMNR price (`holdings.json → warrants_tsm_schedule`): 4,424,565 + 129,375
    (issued Jul 8 / Jun 4, 2025; POS ASR Jul 29, 2025) until Aug 31, 2025; 2,977,739 + 129,375 (3,107,114 at Aug 31, 2025);
    2,914,279 + 129,375 (3,043,654 at Nov 30, 2025); 2,875,037 + 50,875 (2,925,912 at Feb 28, 2026); 2,820,774 + 50,875 from
    May 31, 2026 (unchanged at Aug 31, 2026, 10-K). Exercised warrants become common shares at the next official count (the
    weekly roll-forward does not add exercises), so nothing is counted twice — except possibly in Aug 2025: 1,446,826 warrants
    (all Placement Agent + 214,881 Strategic Advisor) were exercised by Aug 31, 2025 on undisclosed dates, and the Aug 11
    prospectus count used for interpolation may already include some of the resulting shares (up to ~1.2M TSM shares, ~0.6%).
  * The Jul–Aug 2025 counts include the PIPE's pre-funded warrants ($0.0001 strike, economically shares), so those are neither
    deducted nor added again. Options (359,124) remain a sensitivity row (Fully diluted).
* **Deferred tax** ($92.295M at Aug 31, 2025) is held until the Nov 30, 2025 10-Q (where it had reversed to zero).
* Nov 23 → Nov 30, 2025: filed items change ($102.3M → $137.1M excluding CVI: deferred tax −$92.3M, unsettled trades +$125M,
  accrued/contract +$2.2M) and the revalued CVI liability rises with BMNR ($64.8M at $26.00 → $98.7M at $33.12).

From the Aug 30, 2026 snapshot, NAV net of preferred also deducts total balance-sheet liabilities from the latest filing ($33.737M at Aug 31, 2026, 10-K: accrued $12.202M, CVI warrant liability $1.357M, other current $6.547M, non-current lease $1.189M, deferred tax $2.256M, other non-current incl. Pier Two deferred consideration $10.186M), held at the filed value until the next filing; the BMNP preferred is mezzanine equity, not a liability, so it is deducted only once, at its $350M liquidation preference.
* Valuation scenarios: see **Valuation (Bear / Base / Bull)** below; formulas in `assets/calc.js → computeValuation`, inputs in `data/valuation.json`.

## Valuation (Bear / Base / Bull)

Inputs live in `data/valuation.json` (edit there; the page recomputes with the live ETH price and current estimated share count).
`derived` values are refreshed from the weekly releases by `scripts/build-history.mjs`:
`staked_share_current` (staked ÷ held), `yield_trailing_4w/13w/26w` (averages of Bitmine's stated 7-day yields; the same averages of the independent weekly yields are in `independent_yield_trailing`, for reference).

Method:

* Own staking (treasury) earnings = ETH held × staked share × gross staking yield × (1 − fee leakage) × live ETH price.
* Corporate costs = company cash opex run-rate (excl. stock comp and one-time items) − the part attributed to serving MAVAN clients (current MAVAN client revenue × (1 − MAVAN margin)).
* Treasury business value = (own staking earnings − corporate costs) × (1 − treasury tax, only if positive) × treasury multiple. Losses get no tax benefit (full valuation allowance) and are kept (costs above staking income destroy value). BMNP preferred dividends are not deducted (see preferred_treatment); they never reduce taxable income.
* **BMNP preferred, counted once** (`valuation.json → preferred_treatment = "principal"`): the $350M liquidation preference is deducted from NAV and the dividends are not also subtracted from earnings. The alternative `"principal_and_dividends"` subtracts the dividends from *after-tax* treasury earnings as well. Preferred dividends never reduce taxable income.
* MAVAN third-party value = [existing client revenue × (1 − fee compression) + new client ETH AUM × network yield × take rate] × MAVAN margin × (1 − MAVAN tax, only if positive) × services multiple. A negative margin is kept, not floored at zero: MAVAN's costs (revenue × (1 − margin)) are already taken out of corporate costs, so flooring would drop real costs; a loss gets no tax benefit and is valued as a loss.
* NOL tax shelter = one-off value of U.S. federal and foreign NOL carryforwards from the FY2026 10-K ($271.9M principal, $57.154M tax-effected), added once rather than by lowering the tax rate. A full valuation allowance means none is recognized on the balance sheet.
* SOTP per share = live NAV per share net of the $350M BMNP liquidation preference + (treasury value + MAVAN value + NOL shelter) ÷ estimated shares. Implied mNAV = SOTP ÷ NAV per share (net of preferred).
* Option-premium income and interest are excluded in all cases: the ETH options program lost $143.7M in FY2026 (10-K) and there were no open derivative contracts at August 31, 2026.

**Tax:** FY2026 10-K: $0 current tax, a $92.3M deferred-tax benefit (reversing the FY2025 deferred provision), and a full valuation allowance against net deferred tax assets. NOL carryforwards are $271.9M ($57.154M tax-effected). The $1.14B deferred tax asset on unrealized crypto losses is fully reserved, leaving a $2.256M net deferred tax liability on the balance sheet.
Staking rewards are ordinary income at receipt (Rev. Rul. 2023-14); ETH losses (FY2026 unrealized loss $6.229B; average ETH cost about $3,380) are capital losses and can't offset it.
CAMT likely doesn't apply ($1B threshold; Notice 2025-49 excludes unrealized digital-asset gains).
MAVAN is taxed separately (Pier Two is Australian, 30%). Tax applies only to positive earnings; the NOL shelter is the tax-effected $57.154M (bear $45M).

**No double counting:** NAV counts ETH already held, including staking rewards already received. The earnings value capitalizes only FUTURE net staking income on today's staked base, after costs, with no growth from future ETH purchases. Each week the rewards received move into NAV while the run-rate (and its capitalized value) stays the same, so no reward is counted twice at any point in time. The BMNP preferred is counted once: its $350M liquidation preference is deducted from NAV, so its dividends are not also subtracted from earnings (capitalized, they are the same claim — ≈ $394M at the base 15× after 21% tax). The rule: a perpetual preferred's claim is its dividend stream, so the SOTP deducts the $350M principal once and values earnings before preferred dividends; the weekly dividend ($646,450) still counts as a cash use in the share model. Because a staked-ETH ETF (e.g. BlackRock ETHB) already passes staking yield to holders at ~1.0× NAV, the multiples on Bitmine's own staking income are kept modest — the premium is only for the yield being earned at scale net of costs.

| Input | Bear | Base | Bull | Why |
| --- | --- | --- | --- | --- |
| ETH staked (% of ETH held) | `staked_share_current` | 93% | 97% | Bear: stays at the current share (5,227,037 of 6,051,933 ETH = 86%). Bitmine's stated goal is "staking nearly all of Bitmine's remaining unstaked ETH" (Mar 25, 2026); base 93% (half the remaining gap closed, judgment), bull 97% (keeps ~3% liquid). [6] [2] |
| Gross staking yield (APR) | 2.25% | `yield_trailing_13w` | `yield_trailing_26w` | Base/bull use Bitmine's own stated 7-day yields (13- and 26-week trailing averages, refreshed weekly). Network APR is 2.46–2.6% today with ~35% of ETH staked and a 1.3–2.1M ETH entry queue; consensus rewards scale with 1/√(total stake), so a further ~20% rise in stake cuts yields ~9% → bear 2.25%. [6] [7] [8] [9] |
| Rewards paid away (advisory fee, partners, minority interest) | 8.5% | 3.5% | 3.5% | Since Sep 4, 2026 American Validator LLC receives 1.50% of rewards on Company-staked ETH, and Ethereum Tower owns 2% of MAVAN Holdings (base/bull = 3.5%); both confirmed in the FY2026 10-K, which also shows the prior MSA ended Sep 3 with no termination fee. Bear adds 5% for ETH staked with outside "staking partners" (third-party providers the 10-K says still run some validators) at a Lido-node-operator-like fee. [4] [28] [3] [10] |
| Company cash opex, annual (excl. stock comp, one-time items) | $150.5M | $118.0M | $78.6M | Base = Jun–Aug 2026 quarter × 4 (FY2026 10-K full year − 9 months in the May 31, 2026 10-Q): G&A $41.24M − stock comp $20.65M + cost of sales $10.13M − depreciation/amortization ≈$0.27M − Ethereum Tower MSA fees $0.93M (all booked Jun–Aug; MSA ended Sep 3, 2026 and its 1.5% successor fee is in fee leakage) = $29.51M/qtr. No one-time fees in the quarter ($200.0M full year = the 9-month figure). Latest quarter, not a blend: it is the first full quarter with MAVAN and the asset base the ETH-management fee is charged on (avg ≈$10.9B) matches today's (≈$11.0B); Sep–Feb ran higher (≈$37.7M/qtr) during heavy ETH buying. Bear = management's 12-month cash requirements in the May 10-Q (ETH-management fees up to $50M + overhead $83.0M + working capital $12M + public-company $4M + capex $1.5M), corroborated by the Sep 2025–Feb 2026 run-rate ($150.9M/yr); the 10-K no longer quantifies overhead. Bull = cash G&A only (Jun–Aug G&A − stock comp − MSA fees = $19.66M/qtr × 4), assuming cost of sales is covered by MAVAN client revenue. Higher than the share model's $1.97M/week ($102.4M/yr) because that figure is operating cash flow, already net of interest income, cash service revenue and fees settled in ETH. [28] [1] |
| BMNP preferred dividends, annual (reference) | $33.2M | $33.2M | $33.2M | 3.5M shares of 9.50% Series A Perpetual Preferred on the $100 Stated Amount ≈ $33.25M a year (10-Q; the FY2026 10-K expects ≈$33.3M over the next 12 months). Not subtracted from earnings: the $350M liquidation preference is deducted from NAV instead, and capitalizing the dividends as well would count the same claim twice. Never a pre-tax deduction (preferred dividends are paid from after-tax income). Used only by the alternative treatment (preferred_treatment = principal_and_dividends), after tax. [28] [1] [27] |
| Tax rate on treasury/staking earnings (if positive) | 23% | 21% | 15% | Staking rewards are ordinary income when received (Rev. Rul. 2023-14). Base 21% federal (Nevada has no corporate income tax); bear 23% adds some state tax; bull 15% for deductions/credits (judgment). The FY2026 10-K rate reconciliation uses the 21% federal statutory rate with $0 state and $0 Australian tax (current and deferred), so base stays 21% and bear's 23% is a cushion for future state nexus. FY2025: $0 current tax, the 20.9% effective rate was all deferred; now a full valuation allowance and no cash taxes. ETH losses (price well below Bitmine's ~$3,517 average cost) are capital losses and can't offset ordinary staking income. CAMT unlikely ($1B threshold; Notice 2025-49 excludes unrealized digital-asset gains). No tax benefit on losses. [18] [28] [19] [20] |
| Multiple on net treasury/staking earnings | 6× | 15× | 18.8× | Bear 6× = Lido DAO's treasury-adjusted revenue multiple (staking-protocol comp). Base 15× = money-center banks' market cap ÷ net income (balance-sheet yield businesses). Bull 18.8× = asset managers' forward P/E. Kept below asset-manager levels because staked-ETH ETFs offer the same yield at ~1.0× NAV. [14] [15] [17] |
| MAVAN client revenue run-rate (today) | $28.9M | $28.9M | $28.9M | Latest-quarter run-rate, the same basis as cash opex: MAVAN contributed approximately $10.8M of revenue from Mar 24 through Aug 31, 2026 (FY2026 10-K) − $3.527M through May 31 (10-Q) = ≈$7.27M in Jun–Aug (92 days) → $28.9M a year (the 161-day average is $24.5M; the 10-K rounds to $0.1M, so ±$0.2M). Revenue is recognized gross: as principal node operator Bitmine books the full staking rewards and records amounts passed to delegators as cost of sales (10-K Note 2), so it moves with ETH price and delegated stake. Client assets ≈ $2B (Tom Lee, May and again Oct 7, 2026). [28] [1] [5] [23] [26] |
| Fee compression on existing clients | 25% | 0% | 0% | Institutional commissions are compressing (Messari); bear cuts existing revenue by a quarter. [12] |
| New client ETH staked via MAVAN | $0 | $1,000.0M | $4,000.0M | Disclosed client assets were flat at ~$2B from May to Oct 2026, and no new clients have been named. Bear: no growth. Base +$1B (judgment: midpoint between the flat $2B and the ~$3.9B implied by the 424B5's >$14B less Bitmine's $10.1B). Bull +$4B, back to Pier Two's ~$6B delegated assets of Dec 2025. [23] [22] [25] |
| Fee on new client rewards | 5% | 8% | 10% | MAVAN's standard terms charge 10% of net rewards (bull). Base 8%: large institutions negotiate below list (judgment). Bear 5%: low end of the institutional 5–10% range (Messari). [24] [12] [11] |
| MAVAN operating margin (after its own costs) | −2% | 3% | 12% | Grounded in the FY2026 10-K: MAVAN contributed ≈$10.8M of revenue and a net loss of ≈$0.2M from Mar 24 to Aug 31, 2026 (MD&A; Note 3 says under $0.1M) = about −2%. MAVAN is not a reported segment and the 10-K does not break the loss down, so the add-backs are inferred: amortization of the acquired Pier Two intangibles was $0.54M (Note 11; ≈5% of revenue; $1.07M a year going forward), and Ethereum Tower's revenue-based MSA fees for MAVAN Holdings were $0.93M (≈9%; none before May 31, MSA terminated Sep 3, 2026 with no fee). No earn-out remeasurement or stock comp is disclosed. Margins are thin because revenue is booked gross of delegator payouts. Bear −2% = the reported result (kept negative, no tax benefit). Base 3% = reported + non-cash acquisition amortization. Bull 12% = also without the terminated MSA fees (assumes they were inside MAVAN's result). The earlier 15/25/40% (asset-manager margins) is replaced: it contradicted the actual result. [28] [1] |
| Tax rate on MAVAN earnings (if positive) | 30% | 25% | 21% | Pier Two, MAVAN's main business, is Australian (30% company rate); US rate is 21% plus state. Bear 30%, base 25% (mix), bull 21% (judgment). [21] [3] |
| Multiple on MAVAN after-tax earnings | 8.5× | 12× | 18.8× | Comps only. Bear 8.5× ≈ LDO market cap ÷ protocol revenue. Base 12× = between that staking-protocol comp and money-center banks (15×) (judgment). Bull 18.8× = asset managers' forward P/E. The Pier Two price no longer anchors the multiple: Bitmine paid $30.3M (10-K Note 3: $6.1M cash + $10.5M stock + $12.0M deferred + $1.8M earn-out fair value; up to ≈$40.3M if the full $11.8M earn-out is paid), ≈43× base after-tax earnings at the 10-K margins, so it priced growth, not today's earnings. A negative bear result is multiplied too (a loss is valued as a loss). [13] [15] [28] |
| NOL tax shelter, one-off (FY2026 10-K) | $45.0M | $57.2M | $57.2M | 10-K Note 12: $271.9 million of U.S. federal and foreign NOL carryforwards at August 31, 2026 (tax-effected deferred tax asset $57.154M). They may generally be carried forward indefinitely, subject to applicable limitations. Management recorded a full valuation allowance against net deferred tax assets, so none is recognized on the balance sheet; the SOTP still counts the one-off shelter against future taxable treasury/staking income. Bear ($45M) haircuts for possible limitations; base and bull use the full tax-effected amount. [28] |

Cases — **Bear:** Yields compress as the network stake keeps rising, part of the ETH stays with paid outside partners, costs run at the top of management's guidance, MAVAN stays at its reported small loss, wins no new clients and faces fee pressure, and the market pays only a protocol-token multiple. **Base:** Today's business at its current run-rate: 13-week average Bitmine yield, staking moves toward "nearly all" ETH, Jun–Aug 2026 (10-K) cost run-rate, MAVAN at its 10-K result before acquisition amortization, MAVAN adds $1B of client assets at a typical institutional fee, and financial-sector multiples. **Bull:** Staking near-complete with the 26-week yield (MEV upside), leaner costs, MAVAN grows client assets back to Pier Two's ~$6B at its 10% list fee, the full one-off NOL shelter, and asset-manager multiples.

Sources:

1. [10-Q for quarter ended May 31, 2026 (filed Jul 14, 2026) — full valuation allowance, no income tax expense](https://www.sec.gov/Archives/edgar/data/1829311/000162828026048157/bmnr-20260531.htm)
2. [8-K Ex. 99.1, Mar 25, 2026 — MAVAN launch](https://www.sec.gov/Archives/edgar/data/1829311/000149315226012549/ex99-1.htm)
3. [8-K, Mar 30, 2026 — Pier Two acquisition & Ethereum Tower MSA](https://www.sec.gov/Archives/edgar/data/1829311/000149315226013609/form8-k.htm)
4. [8-K, Sep 8, 2026 — MSA terminated; American Validator fee 1.50% of rewards](https://www.sec.gov/Archives/edgar/data/1829311/000149315226041713/form8-k.htm)
5. [8-K Ex. 99.2, May 11, 2026 — Tom Lee remarks ("staking about $2 billion of client assets")](https://www.sec.gov/Archives/edgar/data/1829311/000149315226022150/ex99-2.htm)
6. [8-K Ex. 99.1, Oct 26, 2026 — weekly update (5,227,037 staked ETH; 2.58% 7-day yield; $318M annualized)](https://www.sec.gov/Archives/edgar/data/1829311/000149315226048429/ex99-1.htm)
7. [validatorqueue.com (beaconcha.in data), Oct 26, 2026 — network APR 2.6%, 35.0% of supply staked, entry queue ~2.1M ETH](https://validatorqueue.com/)
8. [TokenPost staking weekly (Dune), Oct 26, 2026 — APR 2.46–2.47% Oct 18–25; 43.94M ETH staked (35.2%)](https://www.tokenpost.com/news/investing/41001)
9. [CryptoKeyhole, Oct 26, 2026 — consensus-layer rewards scale with 1/√(total stake); entry queue 1.26M ETH](https://cryptokeyhole.com/ethereum-staking/)
10. [Lido — protocol fee 10% of rewards (5% node operators / 5% DAO)](https://lido.fi/how-lido-works/protocol-fee)
11. [Coinbase Prime staking fees — 10% of ETH rewards (retail: 35%, 25.25–31.75% for Coinbase One)](https://help.coinbase.com/en/prime/staking/fees)
12. [Messari, The Institutional Staking Landscape — institutional commissions typically 5–10% of rewards, compressing](https://messari.io/report/the-institutional-staking-landscape)
13. [Digital Asset Database — LDO market cap ≈ 8.5× annualized protocol revenue (Oct 2026)](https://digitalassetdatabase.com/assets/lido-dao/valuation)
14. [Lido DAO LTM dashboard (Dune) — 6.05× treasury-adjusted LTM revenue multiple (Aug 2026)](https://dune.com/bcvfinance/lido-dao-ltm-financial-and-governance-dashboard)
15. [Damodaran, PE by sector (US, Jan 2026): Bank (Money Center) mkt cap/NI 14.99×; Investments & Asset Mgmt forward PE 18.77×, mkt cap/NI 24.80×](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/pedata.html)
16. [FinObservatory (Damodaran data) — US Investments & Asset Mgmt pre-tax operating margin 25.2%](https://finobservatory.org/valuation/industry/investments-asset-management)
17. [iShares Staked Ethereum Trust ETF (ETHB) — passes net staking rewards to ETF holders](https://www.blackrock.com/us/individual/products/348532/ishares-staked-ethereum-trust-etf)
18. [IRS Rev. Rul. 2023-14 — staking rewards are gross income when received](https://www.irs.gov/pub/irs-drop/rr-23-14.pdf)
19. [10-K for FY ended Aug 31, 2025 (filed Nov 21, 2025) — $0 current tax; 20.9% effective rate all deferred](https://www.sec.gov/Archives/edgar/data/1829311/000149315225024679/form10-k.htm)
20. [IRS Notice 2025-49 — CAMT may disregard unrealized fair-value gains/losses on digital assets (interim guidance)](https://www.irs.gov/pub/irs-drop/n-25-49.pdf)
21. [ATO company tax rates — 30% (25% for base-rate entities)](https://www.ato.gov.au/tax-rates-and-codes/company-tax-rates)
22. [424B5 prospectus, Jun 5, 2026 — May 25: 4.7M Bitmine ETH staked through MAVAN, which had >$14B ETH staked globally; Pier Two bought for ~$30.5M + up to $11.8M earn-out](https://www.sec.gov/Archives/edgar/data/1829311/000149315226027521/form424b5.htm)
23. [8-K Ex. 99.2, Oct 7, 2026 — Chairman's Message: MAVAN "managing $2 billion of other people's crypto"](https://www.sec.gov/Archives/edgar/data/1829311/000149315226046088/ex99-2.htm)
24. [MAVAN (Pier Two) staking Terms of Use — service fee 10% of net rewards unless agreed otherwise](https://app.mavan.bitminetech.io/docs/staking-terms-general-02-10-25.pdf)
25. [Lido research forum, Dec 3, 2025 — Pier Two: ~$6B delegated assets, Lido curated/DVT operator](https://research.lido.fi/t/node-operator-admission-pier-two-as-stvault-professional-operator/10952)
26. [Hyperion DeFi 10-Q (Q2 2026) — Kinetiq x Hyperion Hyperliquid validator run with MAVAN (MAVAN gets 25% of commissions)](https://www.sec.gov/Archives/edgar/data/1682639/000110465926095181/hypd-20260630x10q.htm)
27. [Certificate of Designations, 9.50% Series A Perpetual Preferred (8-K Jun 10, 2026, Ex. 3.1) — $100 Stated Amount and liquidation preference; optional redemption 110% to Dec 10, 2027, 105% to Jun 10, 2029, then 100%](https://www.sec.gov/Archives/edgar/data/1829311/000149315226028140/ex3-1.htm)
28. [10-K for FY ended Aug 31, 2026 (filed Nov 10, 2026) — G&A $376.9M, stock comp $59.0M, cost of sales $18.3M, one-time fees $200.0M; MAVAN revenue ~$10.8M and net loss ~$0.2M since Mar 24 (revenue recognized gross); $0 current tax; $271.9M NOLs](https://www.sec.gov/Archives/edgar/data/1829311/000162828026072846/bmnr-20260831.htm)

## Weekly accretion check

Computed for every week in `scripts/build-history.mjs` (`history.json → snapshots[].accretion`), using the v3 model's
estimated issuance (so everything is an estimate):

* NAV/share before the week's actions = last week's assets with ETH revalued at the week's average ETH price.
* **ATM issuance** = est. shares sold × (week's average BMNR close − NAV/share before) ÷ shares after — positive only when
  sold above NAV (mNAV > 1).
* **Buybacks** = shares bought × (NAV/share before − buyback price) ÷ shares after.
* **Staking** = est. rewards × ETH price ÷ shares. **Other** = −(cash opex + BMNP dividends + cash paid above the week's
  average ETH price) ÷ shares. "Market move" (price changes) is reported separately and is not a capital action.
* **ETH per share**: change = capital actions (ETH the week's cash could buy at the average price − dilution from net new
  shares) + staking rewards ÷ shares + premium (ETH lost by paying above the average price) + 10-Q re-anchor true-ups.
  The parts add up exactly to the week's ETH/share change.
* The page sums the weeks inside the selected range (1M … All) and shows last week as a headline card.

## Share-count reconstruction

Bitmine does not disclose weekly ATM sales or a running share count. Official counts come only from 10-Q/10-K filings:

| Date | Shares | Source |
| --- | --- | --- |
| Nov 30, 2025 | 408,578,823 | [10-Q Nov 30, 2025](https://www.sec.gov/Archives/edgar/data/1829311/000149315226002084/form10-q.htm) balance sheet (trade-date basis; later revised to 405,398,823 settlement-date) |
| Jan 12, 2026 | 454,862,451 | same 10-Q, cover page (+46,169,850 ATM shares Dec 1–Jan 12, $1.516B gross) |
| Feb 28, 2026 | 493,905,227 | [10-Q Feb 28, 2026](https://www.sec.gov/Archives/edgar/data/1829311/000149315226016560/form10-q.htm) balance sheet |
| Apr 13, 2026 | 537,628,819 | same 10-Q, cover page — **flagged**: contradicts the filing's own Feb 28 count + 57,107,586 ATM shares sold through Apr 14 (= 551.0M); not used as an anchor |
| May 31, 2026 | 579,652,432 | [10-Q May 31, 2026](https://www.sec.gov/Archives/edgar/data/1829311/000162828026048157/bmnr-20260531.htm) balance sheet |
| Jul 9, 2026 | 603,226,394 | same 10-Q, cover page |
| Aug 31, 2026 | 613,267,022 | [10-K FY ended Aug 31, 2026](https://www.sec.gov/Archives/edgar/data/1829311/000162828026072846/bmnr-20260831.htm) balance sheet (issued and outstanding) |
| Nov 4, 2026 | 626,451,021 | same 10-K, cover page — latest anchor |

Between anchors, for each weekly release *t* (window = day after the previous as-of date through this as-of date), **model v3**:

| Step | Formula / rule |
| --- | --- |
| Est. staking rewards | `min(ETH staked over the last 6 reports) × stated 7-day BMNR yield × days / 365` — i.e. only ETH staked ≥ 5 reports earlier earns (validator entry queue). Lag 5 matches the 10-K's 53,877 ETH from staking for FY2026 within +2.3% (lag 4: +7.3%). Fitted to 10-Q staking revenue: $55.6M modelled vs $52.5M reported for Dec–May (no lag gave $80.0M). |
| Staking yield (input and check) | The input is Bitmine's stated 7-day yield, its own realized rate. Dec 28, 2025 – Feb 1, 2026 releases gave none, so the CESR figure quoted in those releases is used (`staking_yield_source`). The CESR weekly average (`data/cesr.json`: mean of the daily values dated previous as-of + 1 day … as-of) is shown as an independent check per week (`staking_yield_check`, flagged when it differs by > 0.3 pt) and is the input only for weeks with no yield in the release (Nov 30 – Dec 21, 2025, when nothing was staked). Across the 39 weeks with a Bitmine-stated yield, CESR averages 0.04 pt below it (mean absolute gap 0.04 pt). |
| Est. ETH bought | `ETH held_t − ETH held_{t−1} − rewards` (the 10-Q digital-asset roll-forward adds staking rewards to ETH units) |
| ETH price paid (basis per week) | **disclosed**: week inside a quarter with a filed 10-Q → `average daily ETH price in the window × that quarter's paid ÷ market ratio`. **assumed**: after the last filed quarter → `window average × pooled ratio (0.9979)`, low–high ±1%. **on-chain**: tracker prices, only if `use_onchain_price` is switched on (it is off — see below). A release that states the dollars spent on ETH (`eth_purchase_cost_usd`) would be used as disclosed for that week. |
| Other digital-asset cash (10-Q/10-K) | cash paid for digital assets beyond the cost of ETH added (cash-flow statement vs roll-forward): $124.6M in Dec–Feb (Sep–Nov purchases paid later), $112.2M in Mar–May and $25.8M in Jun–Aug (FY2026 10-K), spread over that quarter's weeks by ETH bought (`checkpoints.json → eth_cost_quarterly.cash_timing_items`). None assumed after August 31, 2026. |
| Buyback cost | `shares × disclosed avg price`; else `shares × window avg BMNR close × k`, k calibrated to the disclosed total ($399.6M / 22.9M shares; k ≈ 1.005) |
| Disclosed investments | cash for non-ETH investments (Beast $186M wk of Jan 25 = $180.0M cash + $6.0M capitalized costs per the 10-Q, Note 6 — the release said "$200 million"; the other $20M is an unexercised side-letter right for Beast to sell more preferred; Eightco ~$80M wk of Mar 15; Pier Two ~$6M wk of Mar 29) |
| Option book (not modeled) | Bitmine writes and buys ETH options: premiums received are a cash source, premiums paid and collateral posted are uses. FY2026 (10-K cash-flow statement): premiums paid $125.3M, received $121.4M; net loss on derivative contracts $143.7M. No open derivative contracts at August 31, 2026 and no separate option-collateral line for the year. Weekly values are still unknown, so the model leaves them out (they land in the share-funded amount). |
| Award shares | RSU/award shares from Form 4s in their week, net of shares withheld for tax (`other_shares_issued`): Jan 23 board grants +442,463; Apr 7 officers +9,577; quarterly director vests 22,620 (Apr 23, Jul 23, Oct 23); Tsang +142 (Apr 23, Jul 23), +2,504 (Jun 30), +2,482 (Sep 30), −10 (Oct 23). Unvested RSUs/options excluded. |
| Operating cash burn | `$1,969,051/week` = Dec 2025–Aug 2026 net operating cash flow (−$76.793M ÷ 39; FY2026 10-K − Sep–Nov 10-Q; was $2,278,000 on Dec–May), prorated by days. BMNP dividends are a separate cash use: the actual installment paid in the week (`data/dividends.json`), not a flat $646,450/week. |
| Cash shortfall | `spending − cash drop − disclosed non-common proceeds (BMNP $273.8M)`, spending = ETH cost + other digital-asset cash + buyback cost + investments + operating burn + BMNP dividends paid that week. Negative = surplus. |
| Surplus carry-forward | a surplus offsets the next weeks' shortfalls for at most **3 weeks** and **$5M in total** (oldest used first; anything older or above the cap is dropped). Noise-sized on purpose: cash in releases is rounded to the nearest $1M since Jan 4, 2026, and the ETH price assumption alone is ±1% (≈ ±$0.2M/week at current purchase sizes). |
| Funded by share sales (est.) | `max(0, shortfall − surplus used)`. **Aug 23 – Sep 20, 2026 (‡ on the site)**: cash rose $78M → $714M with no disclosed raise — funding source undisclosed, modeled as ATM equity. The FY2026 10-K shows $545.1M of cash at August 31 (vs $541M in the August 30 release) and no debt. Subsequent events do not identify a post-year-end financing; the cover page increased from 613,267,022 at year-end to 626,451,021 as of November 4, 2026 (+13,183,999), consistent with ongoing ATM sales. |
| Est. shares issued | `funded ÷ window average BMNR close` |
| Shares outstanding | `anchor + Σ issued + RSU/acquisition shares − buybacks`; the week containing a new official count is re-based on it (issuance after that date only, by trading days) |
| Low–high est. | low: operating burn = 0, ETH price −1% (assumed weeks only) and issue at the window's highest close; high: 2× burn, ETH price +1% and the window's lowest close. Shares-outstanding ranges accumulate from the last official count (August 31, 2026). |

### History back to the DAT start (Jul 14 – Nov 23, 2025)

Bitmine announced its ETH treasury strategy on Jun 30, 2025 ($250M PIPE, closed Jul 8). The first disclosed holding is
**163,142 ETH on Jul 14, 2025** ([8-K Ex. 99.1](https://www.sec.gov/Archives/edgar/data/1829311/000164117225018905/ex99-1.htm)),
so the history starts there: 22 releases from Jul 14 to Nov 23, 2025 (including the mid-week Jul 17 and Aug 27 releases).

* **Not disclosed → carried, flagged** (`cash_disclosed` / `btc_disclosed: false`): cash on Jul 14, 17 and 23 (set to $0,
  so NAV/share is a lower bound and mNAV an upper bound; on Jul 17 Bitmine said ~$200M of cash backed 60,000 ETH of
  in-the-money options, which it counted in ETH), cash on Aug 3, 10 and 17 (Jul 28's $401.4M carried); BTC before Jul 28
  (154 BTC from Bitmine's Jun 24 presentation carried; 192 from Jul 28). No staking, Beast, buybacks or BMNP in 2025.
* **Pre-open releases**: the Jul 14 and Jul 17 releases were issued before the market opened (`as_of_before_open`), so
  their mNAV uses the previous close.
* **Shares Jul 14 – Aug 24, 2025** (`checkpoints.json → early_share_counts`): common + pre-funded warrants, interpolated
  between filed counts weighted by each week's ETH purchases ÷ BMNR price; low–high = even split by trading day.
  Jul 8 (62,282,962 = S-3ASR's 80,220,182 − 17,937,220 ATM shares) and Jul 28 (117,185,593 = POS ASR's 121,739,533 −
  4,553,940 advisor/agent warrants) are derived; Jul 23 (112,311,382) and Aug 11 (173,496,950) are 424B5 counts.
  Warrant-exercise timing makes the Jul 28 figure uncertain by up to ~1.9M shares.
* **Anchors Aug 31 – Nov 30, 2025**: 234,712,310 (Aug 31, 10-K cover; the 10-Q shows 234,712,324), 279,524,602
  (Sep 19, 424B5 count before that offering; the prospectus's 295,177,747 is after it), 384,067,823 (Nov 20, 10-K
  cover), then the existing 408,578,823 (Nov 30). The v3 model runs between them with the Sep–Nov 2025 10-Q ETH factor.
  These counts are not in the backtest summary; roll-forward checks are in `backtest.json → early_history_checks`:
  Aug 31 → Sep 19 −0.54%, Sep 19 → Nov 20 +0.44% (both in range), Nov 20 → Nov 30 −2.4% (out of range — the Nov 20
  cover count is likely settlement-basis and Nov 30 trade-date; only the Nov 23 week depends on it).
* The registered direct offering that closed Sep 23, 2025 (5,217,715 shares, $361.75M) is recorded as disclosed
  non-ATM shares/proceeds; Eightco's $20M is a disclosed investment in the Sep 14 week.
* Prices: Yahoo Finance daily ETH-USD / BTC-USD for weeks older than CoinGecko's free 365-day window.

### What Bitmine pays for ETH

The 10-Q digital-asset notes give ETH units held and the cost of ETH purchased, so the average price actually paid per
quarter can be compared with the market (`checkpoints.json → eth_cost_quarterly`, `backtest.json → eth_price`):

| Fiscal quarter | ETH bought | Cost | Paid / ETH | Market avg (purchase-weighted weekly avg) | Paid ÷ market | Cash paid (cash-flow stmt.) |
| --- | --- | --- | --- | --- | --- | --- |
| Sep–Nov 2025 ([10-Q](https://www.sec.gov/Archives/edgar/data/1829311/000149315226002084/form10-q.htm)) | 1,861,886 | $7,527.2M | $4,043 | $4,052 | 0.998 | $7,402.6M |
| Dec 2025–Feb 2026 ([10-Q](https://www.sec.gov/Archives/edgar/data/1829311/000149315226016560/form10-q.htm)) | 732,539 | $2,009.4M | $2,743 | $2,768 | 0.991 | $2,134.4M |
| Mar–May 2026 ([10-Q](https://www.sec.gov/Archives/edgar/data/1829311/000162828026048157/bmnr-20260531.htm)) | 923,853 | $2,036.5M | $2,204 | $2,192 | 1.006 | $2,150.5M |
| Jun–Aug 2026 ([10-K](https://www.sec.gov/Archives/edgar/data/1829311/000162828026072846/bmnr-20260831.htm)) | 454,745 | $837.8M | $1,842 | $1,852 | 0.995 | $866.1M |
| Pooled | 3,973,023 | $12,410.9M | $3,123 | | **0.998** | $12,553.6M |

* Bitmine pays the market average to within about ±1% each quarter; there is no markup and no trend as purchases got
  smaller. v2's 1.05 factor was fitted to the cash-flow statement, which mixes price with settlement timing
  (Sep–Nov purchases paid in Dec–Feb, and $112M more cash than ETH added in Mar–May); v3 keeps the two apart.
* Jun–Aug 2026 is now disclosed from the FY2026 10-K (filed November 10, 2026): Bitmine paid $1,842 per ETH vs a
  $1,852 purchase-weighted weekly average (factor 0.995). Cash paid for digital assets exceeded ETH/other additions
  by $25.8M that quarter (added as a timing item). Weeks after August 31, 2026 use the pooled factor (0.998) ±1%.
* Q1 market average uses the Sep–Nov 2025 weekly 8-K holdings and Yahoo Finance daily ETH closes (computed once,
  stored in `checkpoints.json`); later quarters use the frozen weekly prices in `weekly-prices.json`. Staking units in Q1/Q2
  are estimated from the staking $ ÷ average price (~4k ETH; the 9-month total of 23,582 and the FY total of 53,877 are exact).

**On-chain trackers.** Lookonchain, OnchainLens, EmberCN and others post Bitmine-linked wallets receiving ETH from
FalconX, BitGo, Kraken, Galaxy etc. 50 such transfers since Dec 2025 are in `data/onchain-purchases.json`. Since Jul 9,
2026 there are 10 transfers in 8 of 16 weeks, and their amounts match the week's reported purchase within ±20% in only
2 (Jul 19, Oct 11). The dollar figures are the trackers' spot valuations at withdrawal, not trade prices (except two
Ethereum Foundation OTC sales), and withdrawals usually come after the trades (often after the week closes). Pricing
the tracked part of each week at those figures made the Dec–Feb quarterly cost error worse (+1.35–1.58% vs +0.97%
with the weekly average) and Mar–May no better (−0.55–0.74% vs −0.55%), with dated daily prices no better either.
So they are shown as an "on-chain check" in the data table only. Treat every tracker attribution as probable, not certain.

**Weekly wallet check (`scripts/onchain-check.mjs`).** A second, wallet-based cross-check. `data/onchain-wallets.json`
lists Bitmine-attributed addresses: two clusters of 62 and 129 wallets that each sent exactly 0.001 ETH to one
otherwise-unused address on Aug 31, 2026 (Bitmine's fiscal year-end), a coordinated proof-of-control that includes
wallets trackers had tied to Bitmine, plus tracker-posted wallets added since (each with its source). For each
reporting week (previous as_of → as_of, ~Sunday 5pm ET) the script finds ETH sent to those wallets by labeled
exchanges/OTC desks (FalconX, Coinbase, Kraken, BitGo, Galaxy…), prices each transfer at the hourly ETH/USD candle
(Coinbase; Binance fallback) and stores the ETH-weighted price, the model's assumed price, the difference, the share of
the week's estimated purchases it covers and every transfer in `data/onchain-check.json`; the build copies it to
`snapshots[].onchain_wallet_check` and the This-week card. Free, keyless sources only: an archive RPC
(`eth.drpc.org`, override with `ETH_RPC`) pre-filters wallets by balance/nonce changes, Blockscout supplies transfers
and labels. Limits: attribution is inferred, not disclosed; wallets created after Aug 31, 2026 are only covered once
added from tracker posts; transfers are settlement withdrawals (often after the trade, sometimes in the next week), and
transfer-time prices are not trade prices. Cross-check only — never the price used unless Bitmine discloses it.

**Model v2** (Jul–Oct 2026, before this revision): ETH at weekly average × 1.05, unlimited surplus carry-forward, no
ETH-price range. **Model v1** (before the first backtest): rewards on all ETH staked at the previous report, ETH at the plain weekly average price, $3,257,538/week opex (Mar–May G&A − SBC + cost of sales ÷ 13), no
investments term, each week floored at zero issuance.

### Backtest (out-of-sample, estimate − official)

Each interval starts at an official count and rolls forward using only the weekly releases; `node scripts/build-history.mjs` prints and saves it.

| Interval | Official Δ | v1 error | v2 error | v3 error | v3 walk-forward |
| --- | --- | --- | --- | --- | --- |
| Nov 30 → Jan 12 | +46.28M | −0.82M (−0.18%) | +1.10M (+0.24%) | +1.15M (+0.25%) | +1.44M (+0.32%) |
| Jan 12 → Feb 28 | +39.04M | −2.49M (−0.50%) | −0.42M (−0.09%) | −0.38M (−0.08%) | −0.17M (−0.03%) |
| Feb 28 → May 31 (quarter) | +85.75M | −7.59M (−1.31%) | +0.32M (+0.06%) | +1.40M (+0.24%) | −4.40M (−0.76%) |
| May 31 → Jul 9 | +23.57M | −0.65M (−0.11%) | +0.56M (+0.09%) | −0.34M (−0.06%) | −1.29M (−0.21%) |
| Jul 9 → Aug 31 (held-out when recorded) | +10.04M | +1.50M (+0.24%) | +1.65M (+0.27%) | +1.35M (+0.22%) | +0.97M (+0.16%) |
| Aug 31 → Nov 4 (10-K cover) | +13.18M | −0.51M (−0.08%) | −0.30M (−0.05%) | −0.82M (−0.13%) | −0.82M (−0.13%) |
| Nov 30 → Jul 9 (no re-anchoring) | +194.65M | −11.55M (−1.91%) | +1.56M (+0.26%) | +1.84M (+0.30%) | −4.43M (−0.73%) |
| *Feb 28 → Apr 13 (flagged cover)* | +43.72M | −3.17M | +2.82M | +3.30M | +0.61M |
| *Apr 13 → May 31 (flagged cover)* | +42.02M | −4.42M | −2.50M | −1.89M | −5.05M |

Six clean intervals (the four earlier ones + Jul 9 → Aug 31 + Aug 31 → Nov 4) — mean |error| / bias: **v1 0.40% / −0.32%**,
**v2 0.13% / +0.09%**, **v3 0.16% / +0.07%** (6/6 inside the range), v3 walk-forward 0.27% / −0.11%. v2's lower error comes
from a factor that mixes ETH price with cash timing; it would overstate what Bitmine pays per ETH by ~5% in every week.

**Nov 11, 2026 re-tune (after the held-out result was recorded).** Only changes measured directly from the 10-K were kept:
cash opex $2,278,000 → **$1,969,051/week** (same rule, Dec–Aug operating cash flow −$76.793M ÷ 39 instead of Dec–May) and
staking lag 4 → **5 reports** (chosen because it reproduces the 10-K's ETH received from staking: 55,132 modeled vs 53,877
for Sep 2025–Aug 2026, +2.3%; lag 4 +7.3%, lag 6 −2.7%). Same six intervals: v3 0.17% / +0.09% → **0.16% / +0.07%**.
Fitting parameters to the share backtest itself was rejected: leave-one-out (pick the best setting on five intervals,
score the sixth) gave 0.18–0.20% for opex/lag/carry/full-grid tuning vs 0.17% for untuned v3, i.e. overfitting. Kept
unchanged: ETH factor (pooled 0.998, already includes Jun–Aug; fixed 1.000 or the latest-quarter 0.995 made no
difference), surplus carry-forward (3 weeks / $5M; none or unlimited within ±0.01 pt), staking realization 1.0 and the
ATM issue price (weekly average close). Sub-quarter errors are mostly *timing* (which days inside a week the ATM sold,
when ETH purchases settled) and rounded cash figures in some releases ("$1.0 billion", "$1.2 billion" → ±$50M ≈ ±2M shares).

Current estimate (Nov 8, 2026): **v3 626,451,021** — the 10-K cover count as of November 4, 2026 (newest official count, now an anchor), plus no modeled issuance Nov 5–8 (cash fell; no ETH-funding shortfall).

**Held-out test (Jul 9 → Aug 31, 2026).** Recorded from the FY2026 10-K (filed November 10, 2026): the official
August 31, 2026 balance-sheet count is **613,267,022**. The frozen v3 prediction (information known at Jul 9 only)
was **614,351,108** (low–high 610,994,985–618,019,327), an error of **+1,084,086 shares (+0.18%)**, inside the
predicted range. The 10-K cover page separately reports 626,451,021 shares as of November 4, 2026. The result lives
in `backtest.json → out_of_sample` (and the "Held-out test" tile), frozen verbatim in `checkpoints.json → out_of_sample.recorded`
(commit 439fd4a). v3 parameters were not changed before this error was recorded; the Nov 11 re-tune happened afterwards and
does not alter the recorded result. The interval now also counts in the averages.

### Anchor basis and reconciliations

The Nov 30, 2025 anchor stays on the **trade-date** count (408,578,823, as filed) because the weekly model counts ATM
shares when sold, as do the cover-page counts and Bitmine's weekly releases. The settlement-date figure the later
10-Qs use (405,398,823) is stored alongside it (`shares_settlement_basis`); the 3,180,000 difference is shares sold but
not settled at Nov 30. The Feb 28 and May 31, 2026 balance-sheet counts are settlement-date, so a trade-date roll-forward
ends above them by the shares sold but unsettled at those dates. `checkpoints.json → reconciliation_check` shows both:

| Anchor | Trade-date roll-forward (repo) | Official | Residual | Explained by |
| --- | --- | --- | --- | --- |
| Feb 28, 2026 | 408,578,823 + 84,960,590 ATM sold + 442,463 award vests = 493,981,876 | 493,905,227 | +76,649 (+0.016%) | +200,000 unsettled at Feb 28 − 27,083 other stock comp − 94,518 warrant exercises − 1,750 to settle liabilities |
| May 31, 2026 | 493,905,227 + 87,255,648 ATM sold + 533,884 (Pier Two 501,545 + vests 32,339) = 581,694,759 | 579,652,432 | +2,042,327 (+0.35%) | +2,100,000 unsettled at May 31 − 3,212 other stock comp − 54,461 warrant exercises |

On the settlement-date basis both close with no plug (Nov 30 405,398,823 + 87,940,590 + 469,546 + 94,518 + 1,750 =
493,905,227; Feb 28 + 85,155,648 + 35,551 + 54,461 + 501,545 = 579,652,432). Warrant exercises per quarter
(`checkpoints.json → warrant_exercises`, 10-Q equity statements): Sep–Nov 2025 63,460; Dec 2025–Feb 2026 94,518;
Mar–May 2026 54,461. They are documented reconciling items, not added to the weekly roll-forward (no dated disclosure).

### Tests

`npm test` (Node ≥ 20, no dependencies; runs in `.github/workflows/test.yml` on every push and PR) checks `assets/calc.js`
against the frozen Oct 25, 2026 week (`test/fixtures/oct25.json`: net NAV/share, mNAV and ranges, EV ÷ NAV ex cash,
TSM shares, SOTP under both preferred treatments), unit-tests `scripts/model.mjs`, rebuilds into a temp directory and
checks the Oct 25 share count and range, the v3 backtest summary, the held-out freeze, that the committed
`history.json`/`backtest.json` match the build, the daily-mNAV range helper, and that each anchor reconciliation's residual and its explanation sum to zero.

## Weekly update procedure (Mondays, after Bitmine posts)

1. Open the release: **[@BitMNR](https://x.com/BitMNR)** thread "BitMine provided its latest holdings update for …" (~8:30 AM ET),
   the PR Newswire release it links, and the 8-K (Ex. 99.1) on
   [SEC EDGAR, CIK 1829311](https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001829311&type=8-K) (use the 8-K as the source of record).
2. Read off: as-of date, total ETH, "we acquired N ETH", ETH price used, BTC, Beast stake, Eightco stake $,
   total cash & marketable securities, total staked ETH, stated 7-day BMNR yield, buybacks (shares + avg price), and any
   disclosed share issuance, proceeds, or share count. Also check EDGAR for new 10-K/10-Q/10-KT (cover-page share count),
   424B/S-3 filings and Form 4s (RSU vesting adds shares).
3. Run (add-week first runs `node scripts/fetch-cesr.mjs`, which refreshes `data/cesr.json` for the weekly CESR check;
   the model input is `--yield`. If the fetch fails it warns and the new week has no CESR check — re-run the fetch and
   `node scripts/build-history.mjs` later):

   ```bash
   node scripts/add-week.mjs --date 2026-11-02 --asof 2026-11-01 \
     --eth <total ETH> --acquired <N> --eth-price <release ETH price> --staked <staked ETH> --yield <0.0258> \
     --btc <BTC> --cash <USD> --orbs-value <Eightco $> --beast 180000000 \
     [--buyback-shares <n> --buyback-price <avg>] [--other-shares <RSUs>] \
     [--shares-issued <n>] [--proceeds <USD>] [--eth-cost <USD>] [--shares-outstanding <official count>] \
     --sec "<8-K Ex.99.1 URL>" --x "<@BitMNR post URL>" --notes "<anything unusual>"
   ```

   If the release states a new cumulative buyback total, update `buyback_aggregate` in `data/releases.json` too.
   If a release ever states the dollars spent on ETH, pass `--eth-cost <USD>` (that week's ETH price becomes "disclosed").
   On-chain wallet check (after add-week): add any new tracker-posted Bitmine wallet to `data/onchain-wallets.json →
   tracker` (address, first_seen, source URL), then run `node scripts/onchain-check.mjs --weeks 2 && node
   scripts/build-history.mjs` (re-checks last week too, since withdrawals often land late; ~2–5 min on free APIs).
   It's a cross-check only; "n/a" is a valid result.
   Optional cross-check: add any tracker posts of Bitmine-linked OTC/exchange withdrawals that week (Lookonchain,
   OnchainLens, EmberCN on X) to `data/onchain-purchases.json` (`time_utc`, `eth`, `usd`, `source`); they are shown,
   not used for the price.
   If the release discloses cash spent on a new investment/acquisition, pass `--investments <USD>`; for preferred or
   other non-common proceeds pass `--proceeds <USD>`.
   When an official share count appears (e.g. the FY-Aug-2026 10-K cover), pass `--shares-outstanding <n> --cp-date <date>
   --cp-source "10-K cover page" --cp-url <URL>` (or add it to `data/checkpoints.json`); the estimate re-anchors there.
   Also add any ATM sales the filing discloses to `checkpoints.json → atm_disclosures` and re-run the build: the backtest
   will show how far the model was off for the new interval. For a new 10-Q/10-K, also add the quarter's ETH cost to
   `checkpoints.json → eth_cost_quarterly.quarters` (units purchased, cost of ETH purchased, cash paid for digital
   assets; year-to-date figures minus the previous filing) and, if cash paid ≠ cost of digital assets added, a
   `cash_timing_items` entry. Weeks in that quarter switch from "assumed" to "disclosed" and the pooled factor updates.
4. Check the printed table and the "This week" card: ETH price paid + basis, cash shortfall (spending − cash drop),
   surplus carried from prior weeks (max 3 weeks / $5M), funded by share sales, shares issued (low–high est.). The build also refreshes `valuation.json → derived`, each week's accretion, and the frozen previous-week / 4-week / 12-week intraday regular-hours mNAV ranges (`data/intraday-prices.json`, fallback `data/daily-prices.json`, `history.json → mnav_daily_ranges`). Then
   `npm test`, then `git add data && git commit -m "week of <date>" && git push`. Pages redeploys in ~1 min.
   Review `data/valuation.json` inputs when a new 10-Q/10-K is filed (opex run-rate, MAVAN revenue, preferred dividends).

## Notes / caveats

* **Shares outstanding** between official counts is an estimate with a range (see above); after July 9, 2026 it is entirely estimated. The fiscal year-end changes from Aug 31 to Dec 31 after FY2026; expect a 10-K (FY ended Aug 31, 2026) and later a 10-KT.

* **ORBS** = Eightco Holdings (NASDAQ: ORBS) **stock** — not the "Orbs" crypto token on CoinGecko. 100,655,143 shares per
  Bitmine's 10-Q; weekly snapshots use the reported $ value, the live page uses shares × live price.
* Beast Industries is carried at its $186.0M filed carrying value (10-K; the releases' $180M excludes $6.0M of capitalized costs); $9.96M of other balance-sheet assets are included from Aug 30, 2026. The BMNP preferred is deducted at its $350M liquidation preference plus unpaid accumulated Regular Dividends (daily 30/360); declared unpaid common cash dividends are deducted until paid; filed liabilities are deducted every week from the balance sheet in effect ($33.737M from Aug 30, 2026; see NAV formulas).
* GitHub cron schedules can run late or be skipped under load, which is why stock prices are fetched live from CNBC; the page always shows each price's timestamp and source.

Not investment advice.
