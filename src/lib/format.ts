const numberFormats = new Map<number, Intl.NumberFormat>();

function nf(digits: number) {
  let f = numberFormats.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits });
    numberFormats.set(digits, f);
  }
  return f;
}

const moneyFormat = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });

export function formatNumber(value: number, digits = 1): string {
  return nf(digits).format(value);
}

export function formatMoney(value: number, currency: string): string {
  return `${moneyFormat.format(value)} ${currency}`;
}

export function formatHours(hours: number): string {
  return `${formatNumber(hours, 1)} sa`;
}

export function formatPct(value: number, digits = 0): string {
  return `%${formatNumber(value, digits)}`;
}

export function formatDate(date: Date | null | undefined): string {
  return date ? dateFormat.format(date) : "-";
}

/** <input type="date"> için YYYY-MM-DD */
export function toDateInput(date: Date | null | undefined): string {
  return date ? date.toISOString().slice(0, 10) : "";
}
