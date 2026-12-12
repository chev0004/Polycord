import { languageOptions } from '@/constants/languages';
import { searchOptions } from '@/lib/searchOptions';

const options = languageOptions('en');

export const matchingLanguageCodes = (query: string) =>
  new Set(searchOptions(options, query).map(({ value }) => value));
