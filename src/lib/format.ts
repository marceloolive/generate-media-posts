import { getLocale } from "@/i18n/messages";

function fmt(options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(getLocale(), options);
}

/** "11/12 19h" (pt-BR) or "12/11 7 PM" (en): short slot label for lists. */
export function slotLabel(date: Date) {
  const day = fmt({ day: "2-digit", month: "2-digit" }).format(date);
  const hour =
    getLocale() === "pt-BR"
      ? `${date.getHours()}h`
      : fmt({ hour: "numeric" }).format(date);
  return `${day} ${hour}`;
}

/** "quinta, 11 de dez., 19h" style label for headers. */
export function longSlotLabel(date: Date) {
  const day = fmt({ weekday: "long", day: "numeric", month: "short" }).format(date);
  const hour =
    getLocale() === "pt-BR"
      ? `${date.getHours()}h`
      : fmt({ hour: "numeric" }).format(date);
  const text = `${day}, ${hour}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "1 dez." style label for calendar rows and ranges. */
export function dayMonth(date: Date) {
  return fmt({ day: "numeric", month: "short" }).format(date);
}

/** "7 de dez., 18:40"-style timestamp for history entries. */
export function timeLabel(date: Date) {
  return fmt({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

/** Whole days from now until `date`; negative when it has passed. Read at request time. */
export function daysUntil(date: Date) {
  return Math.floor((date.getTime() - Date.now()) / 86_400_000);
}

/** When a link made now for `lifetimeMs` should expire. Read at request time. */
export function linkExpiry(lifetimeMs: number) {
  return Date.now() + lifetimeMs;
}
