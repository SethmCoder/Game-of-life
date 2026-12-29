(function (root) {
  const SOURCE = "CNBC public quote feed";

  function parsePrice(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value !== "string") return null;
    const cleaned = value.replace(/,/g, "").trim();
    if (!cleaned || cleaned === "UNCH" || cleaned === "--") return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }

  function readRealTime(value) {
    if (value === true || value === "true" || value === "1") return true;
    if (value === false || value === "false" || value === "0") return false;
    return null;
  }

  function timingLabel(quote) {
    if (!quote) return "Quote unavailable";
    if (quote.realTime === true) return "Live";
    if (quote.realTime === false) return "Delayed";
    return "Timing not reported";
  }

  function normalizeQuote(raw) {
    if (!raw || !raw.symbol) return { ok: false, symbol: raw && raw.symbol, error: "Quote missing." };
    const price = parsePrice(raw.last);
    if (price == null || price <= 0) {
      return { ok: false, symbol: raw.symbol, name: raw.name || raw.symbol, error: "No usable price in the quote." };
    }
    const realTime = readRealTime(raw.realTime);
    return {
      ok: true,
      symbol: raw.symbol,
      name: raw.name || raw.altName || raw.symbol,
      price,
      change: raw.change || "",
      changePct: raw.change_pct || "",
      currency: raw.currencyCode || "USD",
      exchange: raw.exchange || "",
      marketStatus: raw.curmktstatus || "",
      quoteTime: raw.last_time || raw.last_timedate || "",
      realTime,
      timing: timingLabel({ realTime }),
      source: SOURCE,
    };
  }

  function quoteUrl(symbols) {
    const joined = symbols.join("|");
    return "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=" +
      encodeURIComponent(joined).replace(/%7C/g, "|") +
      "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1";
  }

  async function fetchQuotes(symbols) {
    const wanted = symbols.slice();
    try {
      const response = await fetch(quoteUrl(wanted), { cache: "no-store" });
      if (!response.ok) {
        return { ok: false, error: "The quote source returned HTTP " + response.status + ". No prices are shown.", quotes: {} };
      }
      const data = await response.json();
      const rows = data && data.FormattedQuoteResult && data.FormattedQuoteResult.FormattedQuote;
      if (!Array.isArray(rows) || !rows.length) {
        return { ok: false, error: "The quote source returned no prices. Trading is paused.", quotes: {} };
      }
      const quotes = {};
      rows.forEach((row) => {
        const quote = normalizeQuote(row);
        quotes[quote.symbol] = quote;
      });
      wanted.forEach((symbol) => {
        if (!quotes[symbol]) quotes[symbol] = { ok: false, symbol, error: "No quote returned for " + symbol + "." };
      });
      const any = wanted.some((symbol) => quotes[symbol] && quotes[symbol].ok);
      if (!any) return { ok: false, error: "Quotes arrived without usable prices. Trading is paused.", quotes };
      return { ok: true, quotes, source: SOURCE, fetchedAt: new Date().toISOString() };
    } catch (err) {
      return { ok: false, error: "Could not fetch market quotes. " + (err && err.message ? err.message : "Network error.") + " No price is invented.", quotes: {} };
    }
  }

  root.SeattleQuotes = { SOURCE, parsePrice, readRealTime, timingLabel, normalizeQuote, quoteUrl, fetchQuotes };
})(typeof window !== "undefined" ? window : globalThis);
