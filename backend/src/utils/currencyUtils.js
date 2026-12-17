// Approximate baseline FX rates expressed as units per 1 USD.
// Can be overridden via optional FX_RATES_JSON environment variable.
const DEFAULT_RATES_PER_USD = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84,
  CAD: 1.36,
  AUD: 1.53,
  SGD: 1.34,
};

function getFxRates() {
  const raw = process.env.FX_RATES_JSON;
  if (!raw) return DEFAULT_RATES_PER_USD;
  try {
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_RATES_PER_USD };
    for (const [code, rate] of Object.entries(parsed || {})) {
      const upper = String(code).trim().toUpperCase();
      const num = Number(rate);
      if (/^[A-Z]{3}$/.test(upper) && Number.isFinite(num) && num > 0) {
        merged[upper] = num;
      }
    }
    return merged;
  } catch {
    return DEFAULT_RATES_PER_USD;
  }
}

function normalizeCurrencyCode(code, fallback = "USD") {
  const cleaned = String(code || "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(cleaned) ? cleaned : fallback;
}

function convertMinorUnits(amountMinor, fromCurrency, toCurrency) {
  const safeMinor = Number.isFinite(Number(amountMinor)) ? Math.round(Number(amountMinor)) : 0;
  const target = normalizeCurrencyCode(toCurrency, "USD");
  const source = normalizeCurrencyCode(fromCurrency, target);
  if (safeMinor === 0 || source === target) {
    return { amount: safeMinor, converted: false };
  }

  const rates = getFxRates();
  const fromRate = rates[source];
  const toRate = rates[target];
  if (!fromRate || !toRate) {
    return { amount: safeMinor, converted: false, unsupportedRate: true };
  }

  const normalized = Math.round((safeMinor / fromRate) * toRate);
  return { amount: normalized, converted: true };
}

module.exports = {
  DEFAULT_RATES_PER_USD,
  getFxRates,
  normalizeCurrencyCode,
  convertMinorUnits,
};
