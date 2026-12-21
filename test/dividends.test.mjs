// Common cash dividends and BMNP preferred dividend accrual (data/dividends.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { days30360, dividendLiabilities, bmnpPaidInWindow, computeNav } from '../assets/calc.js';

const data = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const out = mkdtempSync(join(tmpdir(), 'bmnr-div-'));
execFileSync(process.execPath, [new URL('../scripts/build-history.mjs', import.meta.url).pathname], { env: { ...process.env, BUILD_OUT: out }, stdio: 'pipe' });
const H = JSON.parse(readFileSync(join(out, 'history.json'), 'utf8'));
const S = H.snapshots, by = Object.fromEntries(S.map((s) => [s.as_of, s]));
const DIV = data('dividends.json');
process.on('exit', () => rmSync(out, { recursive: true, force: true }));

test('30/360 day count matches the Certificate of Designations examples', () => {
  assert.equal(days30360('2026-06-10', '2026-06-22'), 12);
  assert.equal(days30360('2026-06-22', '2026-06-26'), 4);
  assert.equal(days30360('2026-06-26', '2026-07-06'), 10);
  assert.equal(days30360('2026-07-06', '2026-07-10'), 4);
  assert.equal(days30360('2026-08-28', '2026-09-04'), 6);
  assert.equal(days30360('2026-10-30', '2026-11-06'), 6);
  assert.equal(days30360('2026-12-18', '2026-12-28'), 10);
  assert.equal(days30360('2026-12-28', '2027-01-04'), 6);
  assert.equal(days30360('2027-02-26', '2027-03-05'), 9);
  assert.equal(days30360('2026-06-10', '2026-06-10'), 0);
});

test('common dividends: only the two $0.01 declarations, deducted from declaration until payment', () => {
  assert.equal(DIV.common.length, 2);
  const [a, b] = DIV.common;
  assert.equal(a.declared, '2025-11-21');
  assert.equal(a.record, '2025-12-08');
  assert.equal(a.payable, '2025-12-29');
  assert.equal(a.record_shares, 425841924);
  assert.equal(a.usd, 4258419.24);
  assert.equal(b.declared, '2026-11-25');
  assert.equal(b.payable, '2026-12-29');
  // 2025 dividend is a liability on Nov 23 … Dec 28 snapshots only
  assert.equal(by['2025-11-16'].common_dividend_payable_usd, undefined);
  for (const d of ['2025-11-23', '2025-11-30', '2025-12-07', '2025-12-14', '2025-12-21', '2025-12-28']) {
    assert.equal(by[d].common_dividend_payable_usd, 4258419.24, d);
  }
  assert.equal(by['2026-01-04'].common_dividend_payable_usd, undefined);
  // 2026 dividend from the Nov 29 week (declared Nov 25); still unpaid at Dec 6
  assert.equal(by['2026-11-22'].common_dividend_payable_usd, undefined);
  for (const d of ['2026-11-29', '2026-12-06']) {
    const w = Math.round(by[d].shares_outstanding * 0.01 * 100) / 100;
    assert.equal(by[d].common_dividend_payable_usd, w, d);
  }
  // no double count: after the 2025 payment the liability is gone (release cash already reflects it)
});

test('BMNP payments: 41 disclosed installments, FY2026 paid total matches the 10-K', () => {
  assert.equal(DIV.bmnp.payments.length, 41);
  assert.equal(DIV.bmnp.issued, '2026-06-10');
  const paidFy = DIV.bmnp.payments.filter((p) => p.payable <= '2026-08-31').reduce((t, p) => t + p.usd, 0);
  assert.ok(Math.abs(paidFy - 7_296_000) < 1000, String(paidFy)); // 10-K is in thousands
  const declFy = DIV.bmnp.payments.filter((p) => p.number <= 12).reduce((t, p) => t + p.usd, 0);
  assert.ok(Math.abs(declFy - 7_850_000) < 1000, String(declFy));
  assert.equal(DIV.bmnp.payments.filter((p) => p.reconstructed).length, 1);
  assert.equal(DIV.bmnp.payments.find((p) => p.reconstructed).payable, '2026-07-06');
  // Dec 7, 2026 8-K: Div #29–#41
  const late = DIV.bmnp.payments.filter((p) => p.number >= 29);
  assert.equal(late.length, 13);
  assert.equal(late[0].payable, '2027-01-04');
  assert.equal(late.at(-1).payable, '2027-03-26');
});

test('BMNP accrued dividends: 30/360 from the last payment (or issuance), never the $350M preference', () => {
  const daily = 3_500_000 * 100 * 0.095 / 360;
  // before issuance
  assert.equal(by['2026-06-07'].bmnp_dividends_accrued_usd, undefined);
  // Jun 14, 2026: 4 days from Jun 10, no payment yet
  assert.equal(by['2026-06-14'].bmnp_dividends_accrued_usd, Math.round(daily * 4 * 100) / 100);
  // Jun 21: still before the Jun 22 payment → 11 days
  assert.equal(by['2026-06-21'].bmnp_dividends_accrued_usd, Math.round(daily * 11 * 100) / 100);
  // after a Friday payment, accrual resets (Jun 28 is after Jun 26 payment)
  assert.equal(by['2026-06-28'].bmnp_dividends_accrued_usd, Math.round(daily * days30360('2026-06-26', '2026-06-28') * 100) / 100);
  // $350M liquidation preference is still deducted separately from Jun 10
  assert.equal(by['2026-06-14'].preferred_usd, 350_000_000);
  // Dec 6, 2026: last payment Dec 4, 2 days accrued — not the remaining declared installments
  assert.equal(by['2026-12-06'].bmnp_dividends_accrued_usd, Math.round(daily * 2 * 100) / 100);
  // helper agrees
  const x = dividendLiabilities(DIV, '2026-12-06', 626451021);
  assert.equal(x.bmnp_usd, by['2026-12-06'].bmnp_dividends_accrued_usd);
});

test('cash model uses actual BMNP payments in the week they are paid, not $646,450 every week', () => {
  // week ending Aug 28, 2026 includes Div #11 ($646,450) paid Aug 28
  assert.equal(bmnpPaidInWindow(DIV, '2026-08-23', '2026-08-30'), 0.1847 * 3_500_000);
  assert.equal(bmnpPaidInWindow(DIV, '2026-08-16', '2026-08-23'), 0.1847 * 3_500_000); // #10 paid Aug 21
  assert.equal(bmnpPaidInWindow(DIV, '2026-08-30', '2026-09-07'), 0.1583 * 3_500_000); // #12 paid Sep 4
  // a week with no payment date
  assert.equal(bmnpPaidInWindow(DIV, '2026-09-07', '2026-09-08'), 0);
});

test('computeNav adds dividend liabilities on top of filed liabilities and the $350M preference, once', () => {
  const h = { ...data('holdings.json'), dividends: DIV, as_of: '2026-12-06' };
  const px = { ETH: 1450, BTC: 90000, BMNR: 13, ORBS: 0.5, date: '2026-12-06' };
  const nav = computeNav(h, px);
  const daily = 3_500_000 * 100 * 0.095 / 360;
  const common = h.shares_outstanding * 0.01;
  assert.ok(Math.abs(nav.dividends.common_usd - common) < 1);
  assert.equal(nav.dividends.bmnp_usd, Math.round(daily * 2 * 100) / 100);
  // Preference is the BMNP liquidation preference currently outstanding (falls when BMNP shares are repurchased).
  assert.equal(nav.net, nav.full - h.preferred.liquidation_usd - nav.liab);
  assert.ok(nav.liab > common);
  // after the Dec 29, 2026 common payment the common liability is gone; BMNP still accrues
  const after = computeNav(h, { ...px, date: '2026-12-29' });
  assert.equal(after.dividends.common_usd, 0);
  assert.ok(after.dividends.bmnp_usd > 0);
});
