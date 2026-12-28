const ghsNumberFormatter = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-GH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeOnlyFormatter = new Intl.DateTimeFormat("en-GH", {
  hour: "numeric",
  minute: "2-digit",
});

export function formatPriceFromPesewas(pricePesewas: number): string {
  if (pricePesewas <= 0) {
    return "Free";
  }

  return `GH₵${ghsNumberFormatter.format(pricePesewas / 100)}`;
}

export function formatStartingPrice(
  ticketTypes: ReadonlyArray<{ price_pesewas: number }>
): string {
  if (ticketTypes.length === 0) {
    return "TBA";
  }

  let min = ticketTypes[0].price_pesewas;
  let max = ticketTypes[0].price_pesewas;

  for (const tier of ticketTypes) {
    if (tier.price_pesewas < min) min = tier.price_pesewas;
    if (tier.price_pesewas > max) max = tier.price_pesewas;
  }

  const formattedMin = formatPriceFromPesewas(min);
  if (min === max) {
    return formattedMin;
  }

  return min === 0 ? "From Free" : `From ${formattedMin}`;
}

export function formatEventDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "Date TBA";
  }
  return dateTimeFormatter.format(date);
}

export function formatEventDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "Date TBA";
  }
  return shortDateFormatter.format(date);
}

export function formatEventTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return timeOnlyFormatter.format(date);
}

export function formatCapacity(capacity: number): string {
  return new Intl.NumberFormat("en-GH").format(capacity);
}

export function isPastEvent(isoDate: string, nowMs: number): boolean {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.getTime() < nowMs;
}
