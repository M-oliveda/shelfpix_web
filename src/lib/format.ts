import { TIME_ZONE } from "@/i18n/routing";

/** Cents in a whole number of BRL; the only conversion point outside the gateway adapter. */
const CENTS_PER_REAL = 100;

/** A BRL amount in integer cents, formatted for `locale` (currency is always BRL, §6.7). */
export function formatPrice(cents: number, locale: string): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(
        cents / CENTS_PER_REAL,
    );
}

/** A date and time in the app's time zone, formatted for `locale`. */
export function formatDateTime(value: Date | string, locale: string): string {
    return new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: TIME_ZONE,
    }).format(new Date(value));
}
