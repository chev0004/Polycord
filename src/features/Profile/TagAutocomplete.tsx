'use client';

import * as Popover from '@radix-ui/react-popover';
import { useLocale, useTranslations } from 'next-intl';
import { type RefObject, useEffect, useId, useRef, useState } from 'react';
import { MdAdd } from 'react-icons/md';
import { TextInput } from '@/components/Form';
import {
  isDefaultTagId,
  isTypedSpelling,
  resolveTag,
  tagLabel,
} from '@/lib/defaultTags';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import {
  fetchTagSuggestions,
  type TagSuggestion,
} from './tagSuggestionsRequest';

const MIN_TAG_LENGTH = 2;
const MAX_TAG_LENGTH = 20;
const SEARCH_DELAY_MS = 200;

type Suggestions =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; tags: TagSuggestion[] };

type CachedSuggestions = {
  at: number;
  request: Promise<TagSuggestion[]>;
  tags?: TagSuggestion[];
};

type TagOption = {
  tag: string;
  count: number;
  create?: boolean;
  asTyped?: boolean;
};

type TagAutocompleteProps = {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  selected: string[];
  onAdd: (tag: string, asTyped?: boolean) => void;
  placeholder: string;
  error?: boolean;
  suggestOnFocus: boolean;
  suppressed: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
};

const optionClasses =
  'flex min-h-10 w-full items-center justify-between gap-2 rounded-list-item px-3 text-left text-foreground text-sm transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] data-[highlighted]:bg-background-main data-[highlighted]:text-primary-light max-md:min-h-11';

const statusClasses = 'px-3 py-2.5 text-sm text-subtle';

export const TagAutocomplete = ({
  id,
  value,
  onValueChange,
  selected,
  onAdd,
  placeholder,
  error,
  suggestOnFocus,
  suppressed,
  inputRef,
}: TagAutocompleteProps) => {
  const t = useTranslations('Profile');
  const locale = useLocale();
  useDefaultTagsVersion();
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const cache = useRef(new Map<string, CachedSuggestions>());
  const [result, setResult] = useState<{ key: string; value: Suggestions }>();
  const query = value.trim().toLowerCase();
  const shown = open && !suppressed && (suggestOnFocus || query !== '');
  const excluded = JSON.stringify(
    [...new Set(selected.map((tag) => tag.toLowerCase()))].sort(),
  );
  const key = JSON.stringify([query, excluded]);
  const entry = cache.current.get(key);
  const cached =
    entry && (!entry.tags || Date.now() - entry.at < 60_000)
      ? entry
      : undefined;
  const suggestions: Suggestions = cached?.tags
    ? { status: 'ready', tags: cached.tags }
    : result?.key === key
      ? result.value
      : { status: 'loading' };

  useEffect(() => {
    if (!shown) return;
    let cancelled = false;
    const timer = setTimeout(
      () => {
        let entry = cache.current.get(key);
        if (entry?.tags && Date.now() - entry.at >= 60_000) entry = undefined;
        if (!entry) {
          if (cache.current.size >= 64)
            cache.current.delete(cache.current.keys().next().value as string);
          const request = fetchTagSuggestions(query, JSON.parse(excluded));
          entry = { at: Date.now(), request };
          cache.current.set(key, entry);
          const stored = entry;
          request
            .then((tags) => {
              stored.tags = tags;
              stored.at = Date.now();
            })
            .catch(() => cache.current.delete(key));
        }
        entry.request
          .then((tags) => {
            if (cancelled) return;
            setResult({ key, value: { status: 'ready', tags } });
            setHighlighted(0);
          })
          .catch(() => {
            if (!cancelled) setResult({ key, value: { status: 'error' } });
          });
      },
      cache.current.has(key) || !query ? 0 : SEARCH_DELAY_MS,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shown, query, excluded, key]);

  const lowered = query.toLowerCase();
  const tags = suggestions.status === 'ready' ? suggestions.tags : [];
  const creatable =
    suggestions.status !== 'loading' &&
    query.length >= MIN_TAG_LENGTH &&
    query.length <= MAX_TAG_LENGTH &&
    !isDefaultTagId(resolveTag(query)) &&
    !tags.some(({ tag }) => tag.toLowerCase() === lowered) &&
    !selected.some((tag) => tag.toLowerCase() === lowered);
  const typedDefault =
    suggestions.status !== 'loading' &&
    isTypedSpelling(value, locale) &&
    !selected.includes(resolveTag(value))
      ? resolveTag(value)
      : undefined;
  const options: TagOption[] = [
    ...(typedDefault && !tags.some(({ tag }) => tag === typedDefault)
      ? [{ tag: typedDefault, count: 0 }]
      : []),
    ...tags,
    ...(typedDefault ? [{ tag: value.trim(), count: 0, asTyped: true }] : []),
    ...(creatable ? [{ tag: value.trim(), count: 0, create: true }] : []),
  ];
  const activeOption = options[highlighted];
  useEffect(() => {
    if (shown && activeOption)
      document
        .getElementById(`${listboxId}-${highlighted}`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [shown, activeOption, highlighted, listboxId]);
  const statusMessage =
    suggestions.status === 'loading'
      ? t('tagSuggestionsLoading')
      : suggestions.status === 'error'
        ? t('tagSuggestionsError')
        : tags.length === 0 && !typedDefault
          ? t(query ? 'tagSuggestionsNoMatch' : 'tagSuggestionsEmpty')
          : null;

  const choose = (option: TagOption) => {
    onAdd(option.tag, option.asTyped);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!shown) {
        setOpen(true);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlighted(
        (current) =>
          (current + step + options.length) % Math.max(options.length, 1),
      );
    } else if (event.key === 'Escape' && shown) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab') {
      if (!event.shiftKey && shown && activeOption) {
        event.preventDefault();
        choose(activeOption);
      } else {
        setOpen(false);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (shown && activeOption) choose(activeOption);
      else if (!(shown && query && suggestions.status === 'loading'))
        onAdd(value);
    }
  };

  return (
    <Popover.Root open={shown} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <TextInput
          ref={inputRef}
          id={id}
          value={value}
          onChange={(event) => {
            onValueChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1"
          error={error}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={shown && options.length > 0 ? listboxId : undefined}
          aria-activedescendant={
            shown && activeOption ? `${listboxId}-${highlighted}` : undefined
          }
          autoComplete="off"
        />
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          aria-label={placeholder}
          className="PopoverContent z-50 w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-list border border-gray-500/50 bg-background-dark p-1.5 shadow-lg"
          sideOffset={6}
          align="start"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (event.target === inputRef.current) event.preventDefault();
          }}
        >
          {statusMessage ? (
            <output className={`block ${statusClasses}`}>
              {statusMessage}
            </output>
          ) : query ? null : (
            <p className="px-3 pt-1.5 pb-1 font-semibold text-[11px] text-subtle uppercase tracking-wide">
              {t('tagSuggestionsPopular')}
            </p>
          )}
          {options.length > 0 ? (
            <div
              id={listboxId}
              role="listbox"
              aria-label={t('tagSuggestionsLabel')}
              className="max-h-60 overflow-y-auto"
              onMouseDown={(event) => event.preventDefault()}
            >
              {options.map((option, index) => (
                <button
                  key={`${option.create}:${option.asTyped}:${option.tag}`}
                  type="button"
                  role="option"
                  id={`${listboxId}-${index}`}
                  aria-selected={index === highlighted}
                  tabIndex={-1}
                  data-highlighted={index === highlighted ? '' : undefined}
                  className={optionClasses}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(option);
                  }}
                  onMouseEnter={() => setHighlighted(index)}
                >
                  {option.create || option.asTyped ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <MdAdd size={18} aria-hidden className="shrink-0" />
                      <span className="truncate">
                        {t(option.create ? 'tagCreate' : 'tagAsTyped', {
                          tag: option.tag,
                        })}
                      </span>
                    </span>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        {tagLabel(option.tag, locale)}
                      </span>
                      {option.count ? (
                        <span className="shrink-0 text-subtle text-xs">
                          ({option.count})
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};
