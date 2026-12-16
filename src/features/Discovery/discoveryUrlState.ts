import type { ReadonlyURLSearchParams } from 'next/navigation';
import { normalizeTags } from '@/lib/defaultTags';
import type { DiscoveryFilterValues } from './discoveryFilters';
import {
  DEFAULT_SORT,
  type DiscoverySortValue,
  SORT_OPTIONS,
} from './discoverySort';
import { MAX_SELECTED_TAGS } from './discoveryTags';

export type DiscoveryUrlState = {
  filterValues: DiscoveryFilterValues;
  searchQuery: string;
  selectedTags: string[];
  matchAllTags: boolean;
  sortValue: DiscoverySortValue;
  page: number;
};

export const MAX_STACK_PAGES = 20;

type ReadableParams = URLSearchParams | ReadonlyURLSearchParams;

const SEARCH_PARAM = 'q';
const TAGS_PARAM = 'tag';
const MATCH_PARAM = 'match';
const SORT_PARAM = 'sort';
const PAGE_PARAM = 'page';
const SINGLE_FILTER_PARAMS = [
  ['availability', 'avail'],
  ['voiceIntro', 'voice'],
] as const;

const MULTI_FILTER_PARAMS = [
  ['primaryLanguage', 'primary'],
  ['targetLanguage', 'target'],
  ['country', 'country'],
  ['timezone', 'tz'],
  ['proficiency', 'level'],
] as const;

const MANAGED_PARAMS = [
  SEARCH_PARAM,
  TAGS_PARAM,
  MATCH_PARAM,
  SORT_PARAM,
  PAGE_PARAM,
  ...SINGLE_FILTER_PARAMS.map(([, param]) => param),
  ...MULTI_FILTER_PARAMS.map(([, param]) => param),
];

const isSortValue = (value: string | null): value is DiscoverySortValue =>
  value !== null && (SORT_OPTIONS as readonly string[]).includes(value);

const parsePage = (value: string | null): number => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 1 ? page : 1;
};

const toFirstValue = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? (value[0] ?? '') : (value ?? '');

export const parseDiscoveryState = (
  params: ReadableParams,
): DiscoveryUrlState => {
  const filterValues: DiscoveryFilterValues = {};

  for (const [id, param] of MULTI_FILTER_PARAMS) {
    const values = params
      .getAll(param)
      .slice(0, 50)
      .map((value) => value.slice(0, 64));
    if (values.length > 0) {
      filterValues[id] = values;
    }
  }

  for (const [id, param] of SINGLE_FILTER_PARAMS) {
    const value = params.get(param);
    if (value) {
      filterValues[id] = value;
    }
  }

  const sort = params.get(SORT_PARAM);

  return {
    filterValues,
    searchQuery: (params.get(SEARCH_PARAM) ?? '').slice(0, 200),
    selectedTags: normalizeTags(
      params.getAll(TAGS_PARAM).map((value) => value.slice(0, 50)),
    ).slice(0, MAX_SELECTED_TAGS),
    matchAllTags: params.get(MATCH_PARAM) === 'all',
    sortValue: isSortValue(sort) ? sort : DEFAULT_SORT,
    page: parsePage(params.get(PAGE_PARAM)),
  };
};

export type DiscoveryFilterTarget =
  | 'tag'
  | 'primaryLanguage'
  | 'targetLanguage'
  | 'country';

const FILTER_TARGET_PARAM: Record<DiscoveryFilterTarget, string> = {
  tag: TAGS_PARAM,
  primaryLanguage: 'primary',
  targetLanguage: 'target',
  country: 'country',
};

export const buildDiscoveryFilterHref = (
  locale: string,
  target: DiscoveryFilterTarget,
  value: string,
): string => {
  const params = new URLSearchParams();
  params.set(FILTER_TARGET_PARAM[target], value);
  return `/${locale}?${params.toString()}`;
};

export const buildDiscoveryQuery = (
  state: DiscoveryUrlState,
  base?: ReadableParams,
): string => {
  const params = new URLSearchParams(base ? base.toString() : undefined);
  for (const param of MANAGED_PARAMS) {
    params.delete(param);
  }

  for (const [id, param] of MULTI_FILTER_PARAMS) {
    const value = state.filterValues[id];
    if (Array.isArray(value)) {
      for (const entry of value) {
        params.append(param, entry);
      }
    } else if (value) {
      params.append(param, value);
    }
  }

  for (const [id, param] of SINGLE_FILTER_PARAMS) {
    const value = toFirstValue(state.filterValues[id]);
    if (value) {
      params.set(param, value);
    }
  }

  for (const tag of state.selectedTags) {
    params.append(TAGS_PARAM, tag);
  }
  if (state.matchAllTags) {
    params.set(MATCH_PARAM, 'all');
  }

  if (state.searchQuery.trim()) {
    params.set(SEARCH_PARAM, state.searchQuery);
  }
  if (state.sortValue !== DEFAULT_SORT) {
    params.set(SORT_PARAM, state.sortValue);
  }
  if (state.page > 1) {
    params.set(PAGE_PARAM, String(state.page));
  }

  return params.toString();
};
