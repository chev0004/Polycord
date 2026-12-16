import { z } from 'zod';
import { isValidCountryCode } from '@/constants/countries';
import { isValidLanguageCode } from '@/constants/languages';
import { isDefaultTagId } from './defaultTags';

export const BIO_MIN = 10;
export const BIO_MAX = 500;
export const BIO_MAX_LINES = 9;
export const TAG_MIN = 2;
export const TAG_MAX = 20;

export const languageCodeField = (messages: {
  required?: string;
  invalid: string;
}) => {
  const base = messages.required
    ? z.string().min(1, { message: messages.required })
    : z.string();
  return base.refine((code): boolean => isValidLanguageCode(code), {
    message: messages.invalid,
  });
};

export const optionalCountryField = (message: string) =>
  z
    .string()
    .refine((value) => !value || isValidCountryCode(value), { message })
    .optional();

export const normalizeBio = (value: string): string =>
  value
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{Cc}\n]/gu, '')
    .replace(/[\u00AD\u200B\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/[^\S\n]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const bioField = (messages: {
  required?: string;
  tooShort: string;
  tooLong: string;
  tooManyLines: string;
}) => {
  const base = z.string().overwrite(normalizeBio);
  return (
    messages.required ? base.min(1, { message: messages.required }) : base
  )
    .min(BIO_MIN, { message: messages.tooShort })
    .max(BIO_MAX, { message: messages.tooLong })
    .refine((value) => value.split('\n').length <= BIO_MAX_LINES, {
      message: messages.tooManyLines,
    });
};

export const tagItemField = (messages: { tooShort: string; tooLong: string }) =>
  z
    .string()
    .trim()
    .refine((value) => isDefaultTagId(value) || value.length >= TAG_MIN, {
      message: messages.tooShort,
    })
    .refine((value) => isDefaultTagId(value) || value.length <= TAG_MAX, {
      message: messages.tooLong,
    });

export const hasUniqueTags = (items: string[]): boolean =>
  new Set(items.map((item) => item.toLowerCase())).size === items.length;
