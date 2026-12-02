// Rates service — currency conversion on top of a rates provider.
//
// Flow: controller -> service (this file) -> provider (frankfurter, ECB data).
// The service caches for an hour, converts donations into one total, and reports
// the currencies it could not convert instead of pretending the sum is complete.
// A network failure is not an error for the page: it degrades to "rates
// unavailable" so the dashboard still renders.

const frankfurter = require('../providers/rates/frankfurter.provider');

const CACHE_TTL_MS = 60 * 60 * 1000;
const BASE = 'TRY';

let cache = { at: 0, value: null };

async function rates() {
  const now = Date.now();
  if (cache.value && now - cache.at < CACHE_TTL_MS) {
    return cache.value;
  }

  try {
    const fresh = await frankfurter.fetchRates(BASE);
    cache = { at: now, value: fresh };
    return fresh;
  } catch (err) {
    console.error(`Exchange rates unavailable: ${err.message}`);
    return null;
  }
}

// How many TRY one unit of `currency` is worth, or null when the rate is missing.
function rateToBase(snapshot, currency) {
  if (!snapshot) {
    return null;
  }
  if (currency === snapshot.base) {
    return 1;
  }

  const quoted = snapshot.rates[currency];
  if (!quoted) {
    return null;
  }

  // rates[X] = X per 1 TRY, so TRY per 1 X is the inverse.
  return 1 / quoted;
}

// Sums a list of donations ({ amount, currency }) into TRY.
// Returns { total, date, converted, missing } — `missing` lists currencies that had
// no rate, so the caller can label the total honestly.
async function donationsInBase(donations) {
  const snapshot = await rates();
  const missing = new Set();
  let total = 0;
  let converted = 0;

  donations.forEach((donation) => {
    const rate = rateToBase(snapshot, donation.currency);
    if (rate === null) {
      missing.add(donation.currency);
      return;
    }
    total += donation.amount * rate;
    converted += 1;
  });

  return {
    total: Number(total.toFixed(2)),
    base: BASE,
    date: snapshot ? snapshot.date : null,
    available: Boolean(snapshot),
    converted,
    missing: [...missing],
  };
}

module.exports = { donationsInBase, rateToBase, rates, BASE };
