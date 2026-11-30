import { z } from 'zod';

export const GRANT_UNITS = ['weeks', 'months', 'years'] as const;

export type GrantUnit = (typeof GRANT_UNITS)[number];

export const GRANT_MAX: Record<GrantUnit, number> = {
  weeks: 52,
  months: 24,
  years: 5,
};

export const isValidGrant = (amount: number, unit: GrantUnit) =>
  Number.isInteger(amount) && amount >= 1 && amount <= GRANT_MAX[unit];

export const grantExpiry = (from: Date, amount: number, unit: GrantUnit) => {
  if (unit === 'weeks') return new Date(from.getTime() + amount * 604800000);
  const until = new Date(from);
  const day = until.getUTCDate();
  until.setUTCDate(1);
  until.setUTCMonth(until.getUTCMonth() + (unit === 'years' ? 12 : 1) * amount);
  const lastDay = new Date(
    Date.UTC(until.getUTCFullYear(), until.getUTCMonth() + 1, 0),
  ).getUTCDate();
  until.setUTCDate(Math.min(day, lastDay));
  return until;
};

export const purchaseDate = (day: string) => new Date(`${day}T23:59:59.999Z`);

export const purchaseExpiry = (day: string) =>
  grantExpiry(purchaseDate(day), 1, 'months');

export const isValidPurchaseDay = (day: string) =>
  purchaseExpiry(day).getTime() > Date.now() &&
  day <= new Date(Date.now() + 86400000).toISOString().slice(0, 10);

export const premiumPurchaseSchema = z
  .object({ userId: z.uuid(), purchasedOn: z.iso.date() })
  .refine(({ purchasedOn }) => isValidPurchaseDay(purchasedOn));

export const premiumGrantSchema = z
  .object({
    userId: z.uuid(),
    amount: z.number(),
    unit: z.enum(GRANT_UNITS),
  })
  .refine(({ amount, unit }) => isValidGrant(amount, unit));
