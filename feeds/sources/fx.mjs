/* Exchange rates from the European Central Bank's daily file, read through Frankfurter. */
import { getJson, pos } from '../lib.mjs';
export const rates = async fetcher => {
  const d = await getJson('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP,JPY', {}, fetcher), r = d.rates || {};
  if (!pos(r.USD) || !pos(r.GBP) || !pos(r.JPY)) throw new Error('A currency is missing');
  return { date: d.date, EUR: 1, USD: r.USD, GBP: r.GBP, JPY: r.JPY };
};
