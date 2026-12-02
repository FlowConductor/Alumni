// Frankfurter rates provider — reference exchange rates published by the European
// Central Bank, read over HTTP. No API key and no account: this is the second
// external service the app talks to, and it exists so the donation ledger can be
// totalled in one currency.
//
// One endpoint, one shape: { amount, base, date, rates } where rates[X] is how many
// X one unit of the base buys.

const BASE_URL = 'https://api.frankfurter.app';
const TIMEOUT_MS = 5000;

async function fetchRates(base = 'TRY') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/latest?from=${encodeURIComponent(base)}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Frankfurter answered ${response.status}`);
    }

    const body = await response.json();
    if (!body || typeof body.rates !== 'object') {
      throw new Error('Frankfurter returned an unexpected body');
    }

    return { base: body.base, date: body.date, rates: body.rates };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { name: 'frankfurter', fetchRates };
