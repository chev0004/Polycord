'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useMemo } from 'react';
import {
  type Control,
  Controller,
  useFieldArray,
  useFormState,
  useWatch,
} from 'react-hook-form';
import { MdAdd, MdClose } from 'react-icons/md';
import {
  Combobox,
  FieldError,
  FormGroup,
  Label,
  Select,
} from '@/components/Form';
import { languageOptions, Proficiency, proficiencyOptions } from '@/constants';
import { searchOptions } from '@/lib/searchOptions';
import {
  FREE_LANGUAGE_CAP,
  PREMIUM_LANGUAGE_CAP,
  type ProfileFormValues,
} from './schema';

export const createEmptyLanguageRow = () => ({
  language: '',
  level: Proficiency.BEGINNER as string,
});

type TargetLanguagesEditorProps = {
  control: Control<ProfileFormValues>;
  premium?: boolean;
};

type RowError = {
  language?: { message?: string };
  level?: { message?: string };
};

export const TargetLanguagesEditor = ({
  control,
  premium = false,
}: TargetLanguagesEditorProps) => {
  const t = useTranslations('Profile');
  const locale = useLocale();
  const { fields, append, remove, swap } = useFieldArray({
    control,
    name: 'targetLanguages',
  });
  const primaryLanguage = useWatch({ control, name: 'primaryLanguage' });
  const rows = useWatch({ control, name: 'targetLanguages' }) ?? [];
  const { errors } = useFormState({ control, name: 'targetLanguages' });

  const cap = premium ? PREMIUM_LANGUAGE_CAP : FREE_LANGUAGE_CAP;

  const allLanguageOptions = useMemo(() => languageOptions(locale), [locale]);
  const levelOptions = useMemo(() => proficiencyOptions(locale), [locale]);

  const usedLanguages = useMemo(() => {
    const used = new Set<string>();
    if (primaryLanguage) {
      used.add(primaryLanguage);
    }
    for (const row of rows) {
      if (row?.language) {
        used.add(row.language);
      }
    }
    return used;
  }, [primaryLanguage, rows]);

  const error = errors.targetLanguages;
  let errorMessage: string | undefined;
  if (Array.isArray(error)) {
    for (const rowError of error as (RowError | undefined)[]) {
      const message = rowError?.language?.message ?? rowError?.level?.message;
      if (message) {
        errorMessage = message;
        break;
      }
    }
  } else if (error) {
    const rootError = error as {
      message?: string;
      root?: { message?: string };
    };
    errorMessage = rootError.message ?? rootError.root?.message;
  }

  return (
    <FormGroup>
      <Label htmlFor="target-language-0" required>
        {t('targetLanguagesLabel')}
      </Label>
      <div className="flex flex-col gap-2.5">
        {fields.map((rowField, index) => {
          const currentLanguage = rows[index]?.language ?? '';
          const hidden = index >= cap;
          const languageLabel =
            allLanguageOptions.find(({ value }) => value === currentLanguage)
              ?.label ?? currentLanguage;
          const options = allLanguageOptions.filter(
            (option) =>
              option.value === currentLanguage ||
              !usedLanguages.has(option.value),
          );

          return (
            <Fragment key={rowField.id}>
              {index === cap ? (
                <div className="mt-1 flex flex-col gap-0.5">
                  <p className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
                    {t('hiddenOnFreeTitle')}
                  </p>
                  <p className="text-[12px] text-subtle">
                    {t('hiddenLanguagesNote', { cap })}
                  </p>
                </div>
              ) : null}
              <div className="grid grid-cols-[minmax(0,1fr)_40px] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_170px_40px]">
                {hidden ? (
                  <p className="flex min-w-0 flex-wrap items-center gap-2 text-muted text-sm sm:col-span-2">
                    {languageLabel}
                    <span className="shrink-0 rounded bg-overlay px-1.5 py-0.5 font-semibold text-soft text-xs">
                      {t('hiddenBadge')}
                    </span>
                  </p>
                ) : (
                  <>
                    <Controller
                      control={control}
                      name={`targetLanguages.${index}.language`}
                      render={({ field }) => (
                        <Combobox
                          {...field}
                          id={`target-language-${index}`}
                          ariaLabel={`${t('targetLanguagesLabel')} ${index + 1}`}
                          className="col-span-2 sm:col-span-1"
                          value={field.value || ''}
                          onValueChange={field.onChange}
                          options={options}
                          filter={searchOptions}
                          placeholder={t('languageSelectPlaceholder')}
                          error={Boolean(errorMessage) && !currentLanguage}
                          errorId="target-languages-error"
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name={`targetLanguages.${index}.level`}
                      render={({ field }) => (
                        <Select
                          {...field}
                          value={field.value}
                          onValueChange={field.onChange}
                          options={levelOptions}
                          placeholder={t('levelPlaceholder')}
                          ariaLabel={t('levelSelectLabel')}
                        />
                      )}
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={fields.length <= 1}
                  aria-label={t('removeLanguage')}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-subtle transition-colors hover:bg-background-darker hover:text-danger focus:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <MdClose size={18} />
                </button>
                {hidden ? (
                  <button
                    type="button"
                    onClick={() => swap(index, cap - 1)}
                    aria-label={t('showLanguageOnProfile', {
                      language: languageLabel,
                    })}
                    className="col-span-full justify-self-start font-semibold text-[12px] text-primary-light focus:outline-none focus-visible:text-primary-lighter"
                  >
                    {t('showOnProfile')}
                  </button>
                ) : null}
              </div>
            </Fragment>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => append(createEmptyLanguageRow())}
        disabled={fields.length >= cap}
        className="inline-flex items-center gap-2 self-start rounded-full border border-line-strong border-dashed px-4 py-2.5 text-[14px] text-muted transition-colors hover:border-primary-dark hover:bg-primary-darker hover:text-primary-light focus:outline-none focus-visible:border-primary-dark focus-visible:bg-primary-darker focus-visible:text-primary-light disabled:cursor-not-allowed disabled:opacity-40"
      >
        <MdAdd size={18} />
        {t('addLanguage')}
      </button>

      <p className="text-[12px] text-subtle">
        {t('languageCounterHint', {
          count: Math.min(fields.length, cap),
          cap,
        })}
      </p>

      {errorMessage ? (
        <FieldError id="target-languages-error">{t(errorMessage)}</FieldError>
      ) : null}

      {!premium && fields.length >= FREE_LANGUAGE_CAP ? (
        <p className="text-[13px] text-muted leading-relaxed">
          {t.rich('languageCapUpsell', {
            freeCap: FREE_LANGUAGE_CAP,
            premiumCap: PREMIUM_LANGUAGE_CAP,
            premiumLink: (chunks) => (
              <Link
                href={`/${locale}/settings#supporter`}
                className="font-semibold text-primary-light focus:outline-none focus-visible:text-primary-lighter"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      ) : null}
    </FormGroup>
  );
};
