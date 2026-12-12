import * as PopoverPrimitive from '@radix-ui/react-popover';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { MdCheck } from 'react-icons/md';
import { normalizeSearch } from '@/lib/normalizeSearch';

type ComboboxOption = { label: string; value: string };

export type ComboboxProps = {
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  options: ComboboxOption[];
  filter?: (options: ComboboxOption[], query: string) => ComboboxOption[];
  className?: string;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  onValueChange: (value: string) => void;
  value: string;
  name?: string;
  error?: boolean;
  errorId?: string;
  disabled?: boolean;
  readOnly?: boolean;
};

export const Combobox = React.forwardRef<HTMLInputElement, ComboboxProps>(
  (
    {
      id,
      ariaLabel,
      placeholder,
      options,
      filter,
      className,
      onBlur,
      onValueChange,
      value,
      name,
      error,
      errorId,
      disabled = false,
      readOnly = false,
    },
    forwardedRef,
  ) => {
    const t = useTranslations('Combobox');
    const listboxId = useId();
    const anchorRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);
    const [loading, setLoading] = useState(false);

    const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
      null,
    );

    const selectedLabel = useMemo(
      () => options.find((option) => option.value === value)?.label ?? '',
      [options, value],
    );

    useEffect(() => {
      setInputValue(selectedLabel);
      setSearchTerm(selectedLabel);
    }, [selectedLabel]);

    useEffect(() => {
      if (inputValue === searchTerm) {
        setLoading(false);
        return;
      }
      const timer = setTimeout(() => {
        setSearchTerm(inputValue);
        setHighlightedIndex(0);
        setLoading(false);
      }, 200);

      return () => clearTimeout(timer);
    }, [inputValue, searchTerm]);

    const filteredOptions = useMemo(() => {
      if (!searchTerm || searchTerm === selectedLabel) {
        return options;
      }
      if (filter) return filter(options, searchTerm);
      const normalizedSearch = normalizeSearch(searchTerm);
      return options.filter((option) =>
        normalizeSearch(option.label).includes(normalizedSearch),
      );
    }, [searchTerm, selectedLabel, options, filter]);

    const rowVirtualizer = useVirtualizer({
      count: filteredOptions.length,
      getScrollElement: () => scrollElement,
      estimateSize: () => 40,
      overscan: 5,
    });

    useEffect(() => {
      if (open && scrollElement && highlightedIndex >= 0) {
        rowVirtualizer.scrollToIndex(highlightedIndex, { align: 'auto' });
      }
    }, [highlightedIndex, open, rowVirtualizer, scrollElement]);

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled || readOnly) return;
      const newValue = event.target.value;
      setInputValue(newValue);
      setOpen(true);
      if (newValue) {
        setLoading(true);
      } else {
        setSearchTerm('');
        setHighlightedIndex(0);
        setLoading(false);
        onValueChange('');
      }
    };

    const openList = () => {
      if (disabled || readOnly) return;
      const selectedIndex = filteredOptions.findIndex(
        (option) => option.value === value,
      );
      setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    };

    const handleSelect = (selectedValue: string) => {
      if (disabled || readOnly) return;
      onValueChange(selectedValue);
      const selectedOptionLabel =
        options.find((option) => option.value === selectedValue)?.label || '';
      setInputValue(selectedOptionLabel);
      setOpen(false);
    };

    const handleInputBlur = (event: React.FocusEvent<HTMLInputElement>) => {
      if (disabled || readOnly) {
        onBlur?.(event);
        return;
      }
      setOpen(false);
      const match = options.find(
        (option) => option.label.toLowerCase() === inputValue.toLowerCase(),
      );

      if (match) {
        if (match.value !== value) {
          onValueChange(match.value);
        }
        setInputValue(match.label);
      } else {
        setInputValue(selectedLabel);
      }

      onBlur?.(event);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (disabled || readOnly) return;
      const { key } = event;
      if (!open) {
        if (key === 'ArrowDown' || key === 'ArrowUp') {
          event.preventDefault();
          setOpen(true);
        }
        return;
      }
      const optionsLength = filteredOptions.length;

      if (key === 'Tab') {
        setOpen(false);
        return;
      }

      if (key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (optionsLength > 0 && !loading) {
        switch (key) {
          case 'ArrowDown':
            event.preventDefault();
            setHighlightedIndex((prev) => (prev + 1) % optionsLength);
            break;
          case 'ArrowUp':
            event.preventDefault();
            setHighlightedIndex(
              (prev) => (prev - 1 + optionsLength) % optionsLength,
            );
            break;
          case 'Enter': {
            event.preventDefault();
            const highlightedOption = filteredOptions[highlightedIndex];
            if (highlightedOption) {
              handleSelect(highlightedOption.value);
            }
            break;
          }
        }
      } else if (key === 'Enter') {
        event.preventDefault();
      }
    };
    return (
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Anchor asChild>
          <div
            ref={anchorRef}
            className={`flex h-12 w-full items-center justify-between rounded-field border bg-background-darker px-4 text-foreground transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              error
                ? 'border-red-500'
                : readOnly || disabled
                  ? 'border-line'
                  : 'border-line focus-within:border-line-strong hover:border-line-strong'
            } ${disabled ? 'opacity-50' : ''} ${className ?? ''}`}
          >
            <input
              ref={forwardedRef}
              id={id}
              name={name}
              type="text"
              role="combobox"
              aria-label={ariaLabel}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={open ? listboxId : undefined}
              aria-activedescendant={
                open && !loading && filteredOptions[highlightedIndex]
                  ? `${listboxId}-${highlightedIndex}`
                  : undefined
              }
              aria-invalid={error || undefined}
              aria-describedby={
                error && id ? (errorId ?? `${id}-error`) : undefined
              }
              value={inputValue}
              disabled={disabled}
              readOnly={readOnly}
              onChange={handleInputChange}
              onBlur={handleInputBlur}
              onKeyDown={handleKeyDown}
              onFocus={openList}
              onClick={() => {
                if (!open) openList();
              }}
              placeholder={placeholder}
              className="w-full bg-transparent text-[15px] text-foreground placeholder-subtle outline-none focus:outline-none disabled:cursor-not-allowed disabled:text-muted"
              autoComplete="off"
            />
          </div>
        </PopoverPrimitive.Anchor>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            className="dropdown-menu-animated z-50 mt-1 w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-list border border-gray-500/50 bg-background-dark shadow-lg"
            sideOffset={6}
            align="start"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (anchorRef.current?.contains(e.target as Node)) {
                e.preventDefault();
              }
            }}
            role="presentation"
          >
            <div
              ref={setScrollElement}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? placeholder}
              className="max-h-60 overflow-y-auto p-1.5"
              onMouseDown={(e) => e.preventDefault()}
            >
              {loading ? (
                <div className="flex h-12 items-center justify-center text-sm text-subtle">
                  {t('loading')}
                </div>
              ) : filteredOptions.length > 0 ? (
                <div
                  style={{
                    height: `${rowVirtualizer.getTotalSize()}px`,
                    width: '100%',
                    position: 'relative',
                  }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                    const option = filteredOptions[virtualItem.index];
                    return (
                      <button
                        type="button"
                        role="option"
                        id={`${listboxId}-${virtualItem.index}`}
                        aria-selected={value === option.value}
                        tabIndex={-1}
                        key={option.value}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: `${virtualItem.size}px`,
                          transform: `translateY(${virtualItem.start}px)`,
                        }}
                        data-highlighted={
                          virtualItem.index === highlightedIndex
                            ? ''
                            : undefined
                        }
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelect(option.value);
                        }}
                        onMouseEnter={() =>
                          setHighlightedIndex(virtualItem.index)
                        }
                        className="flex h-10 items-center justify-between gap-2 rounded-list-item px-3 text-left text-foreground text-sm transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-background-main hover:text-primary-light data-[highlighted]:bg-background-main data-[highlighted]:text-primary-light"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {option.label}
                        </span>
                        {value === option.value && (
                          <span className="inline-flex flex-shrink-0 items-center justify-center">
                            <MdCheck size={18} className="text-primary" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-12 items-center justify-center text-sm text-subtle">
                  {t('noResults')}
                </div>
              )}
            </div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    );
  },
);

Combobox.displayName = 'Combobox';
