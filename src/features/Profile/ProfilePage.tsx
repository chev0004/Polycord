'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import * as Popover from '@radix-ui/react-popover';
import { useLocale, useTranslations } from 'next-intl';
import type React from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Controller,
  type FieldErrors,
  type FieldPath,
  useForm,
} from 'react-hook-form';
import type { IconType } from 'react-icons';
import {
  MdAdd,
  MdArrowUpward,
  MdBolt,
  MdBookmarkBorder,
  MdDeleteOutline,
  MdErrorOutline,
  MdMoreVert,
  MdVisibility,
} from 'react-icons/md';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  pageContainerClass,
  pageHeaderClass,
  pageTitleClass,
} from '@/components/Container';
import {
  Combobox,
  FieldError,
  FormGroup,
  Label,
  TextArea,
  Toggle,
} from '@/components/Form';
import { DraftNotice } from '@/components/Form/DraftNotice';
import { InfoTip } from '@/components/InfoTip';
import {
  menuContentClass,
  menuDividerClass,
  menuItemClass,
} from '@/components/Menu';
import type { ActionSheetItem } from '@/components/Sheet';
import { countryOptions, languageOptions } from '@/constants';
import {
  availabilityPresetToPattern,
  DEFAULT_AVAILABILITY_PATTERN,
} from '@/constants/availability';
import {
  DEFAULT_DISCORD_CARD,
  type DiscordCardLayout,
  isPremiumDiscordCard,
} from '@/constants/discordCards';
import { type DiscoveryProfile, ProfileCard } from '@/features/Discovery';
import { BumpProfileError } from '@/features/Discovery/bumpProfileRequest';
import {
  CUSTOM_CARD_THEME_ID,
  type CustomGradient,
  DEFAULT_CARD_COLOR,
  DEFAULT_CUSTOM_GRADIENT,
  FREE_CARD_COLORS,
  findCardTheme,
  getCustomCardTheme,
  getFreeCardTheme,
} from '@/features/Discovery/cardTheme';
import { useBumpCountdown } from '@/features/Navbar/useBumpCountdown';
import { ReturnLink } from '@/features/Navigation/ReturnLink';
import { FindMoreTags } from '@/features/Tags/FindMoreTags';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { isDefaultTagId, resolveTag, tagLabel } from '@/lib/defaultTags';
import { entitlementLimit } from '@/lib/entitlements';
import { FieldValidationError, SessionExpiredError } from '@/lib/formErrors';
import { searchOptions } from '@/lib/searchOptions';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { AvailabilityEditor } from './AvailabilityEditor';
import { BioCounter } from './BioCounter';
import { BoostDialog, type BoostDialogError } from './BoostDialog';
import { BoostProfileError, type BoostResult } from './boostProfileRequest';
import { CardColorPicker } from './CardColorPicker';
import { DiscordCardPicker } from './DiscordCard/DiscordCardPicker';
import { discordCardVars } from './DiscordCard/theme';
import { useDiscordCardData } from './DiscordCard/useDiscordCardData';
import { MobileCardEditor } from './MobileCardEditor';
import { SectionCard } from './SectionCard';
import {
  type ProfileFormValues,
  profileDraftSchema,
  profileSchema,
} from './schema';
import { TagAutocomplete } from './TagAutocomplete';
import {
  createEmptyLanguageRow,
  TargetLanguagesEditor,
} from './TargetLanguagesEditor';
import { detectTimezone, timezoneOptions } from './timezoneOptions';
import { useBoostState } from './useBoostState';
import {
  type PendingVoiceClip,
  VoiceIntroEditor,
  VoiceIntroSaveError,
} from './VoiceIntroEditor';

type ProfilePageProps = {
  userId?: string;
  boostedUntil?: string;
  boostsRemaining?: number;
  bumpReadyAt?: string;
  bumpPending?: boolean;
  initialValues?: ProfileFormValues;
  mode?: 'create' | 'edit';
  lastBumpedAt?: string;
  onBoostProfile?: () => Promise<BoostResult | undefined> | undefined;
  onBumpProfile?: () => Promise<boolean> | Promise<void> | void;
  onDeleteProfile?: () => Promise<void> | void;
  onSubmit?: (
    data: ProfileFormValues,
    voiceClip: PendingVoiceClip | null,
    removeVoice: boolean,
  ) => Promise<void> | void;
  onViewPublicProfile?: () => void;
  onViewSaved?: () => void;
  premium?: boolean;
  profileId?: string;
  stats?: {
    views30d: number;
    copies30d: number;
    shares30d: number;
    saves: number;
  };
  userAvatarUrl?: string;
  userDisplayName?: string;
  userUsername?: string;
};

const FREE_TAG_CAP = entitlementLimit('profile.tags', false);
const PREMIUM_TAG_CAP = entitlementLimit('profile.tags', true);
const NO_TAGS: string[] = [];
const FIELDS_WITH_ERRORS = new Set([
  'primaryLanguage',
  'targetLanguages',
  'country',
  'timezone',
  'bio',
  'tags',
  'discordCard',
]);

const defaultValues: ProfileFormValues = {
  primaryLanguage: '',
  targetLanguages: [createEmptyLanguageRow()],
  allowAnonymousCopy: true,
  displayTimezone: true,
  displayAvailability: true,
  isPublic: true,
  bio: '',
  availability: availabilityPresetToPattern('flexible'),
  tags: [],
  country: '',
  voiceIntroSeconds: 0,
  cardColor: DEFAULT_CARD_COLOR,
  customGradient: DEFAULT_CUSTOM_GRADIENT,
  accentOverride: null,
  discordCard: DEFAULT_DISCORD_CARD,
  timezone: '',
};

const SettingsRow = ({
  label,
  info,
  children,
}: {
  label: string;
  info?: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-6 rounded-xl bg-background-darker px-4 py-3.5 transition-colors hover:bg-background-main">
    <p className="min-w-0 font-medium text-[15px] text-foreground">
      {label}
      {info ? <InfoTip content={info} /> : null}
    </p>
    <div className="shrink-0">{children}</div>
  </div>
);

const Notice = ({
  id,
  tone,
  children,
}: {
  id?: string;
  tone: 'error' | 'info';
  children: React.ReactNode;
}) =>
  tone === 'error' ? (
    <div
      id={id}
      role="alert"
      className="flex items-center gap-2 rounded-md border border-red-800 bg-danger-surface px-3.5 py-3 text-[14px] text-danger"
    >
      <MdErrorOutline size={18} className="shrink-0" />
      {children}
    </div>
  ) : (
    <output className="rounded-md bg-background-dark px-3.5 py-3 text-[14px] text-soft">
      {children}
    </output>
  );

const MenuItem = ({
  icon: Icon,
  onClick,
  disabled,
  danger,
  children,
}: {
  icon: IconType;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`${menuItemClass} enabled:hover:bg-background-main ${
      danger ? 'text-danger' : 'text-foreground'
    }`}
  >
    <Icon size={20} />
    {children}
  </button>
);

export const ProfilePage: React.FC<ProfilePageProps> = ({
  boostedUntil,
  boostsRemaining,
  bumpReadyAt,
  bumpPending,
  initialValues,
  mode = 'edit',
  lastBumpedAt,
  onBoostProfile,
  onSubmit: onSubmitProp,
  onBumpProfile,
  onDeleteProfile,
  onViewPublicProfile,
  onViewSaved,
  premium = false,
  profileId,
  stats,
  userAvatarUrl,
  userDisplayName,
  userUsername,
  userId,
}) => {
  const timezoneId = useId();
  const bioId = useId();
  const tagsInputId = useId();
  const t = useTranslations('Profile');
  const locale = useLocale();
  useDefaultTagsVersion();
  const isCreate = mode === 'create';
  const submitIdleLabel = isCreate ? t('publishButton') : t('saveProfile');
  const submittingLabel = isCreate ? t('publishing') : t('saving');
  const mobileSubmitIdleLabel = isCreate ? t('publish') : t('save');
  const [tagInput, setTagInput] = useState('');
  const [tagBrowsing, setTagBrowsing] = useState(false);
  const draggedTagIndex = useRef<number | null>(null);
  const [draggingTag, setDraggingTag] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const browseTags = (browsing: boolean) => {
    setTagBrowsing(browsing);
    tagInputRef.current?.focus();
  };
  const [tagError, setTagError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [voiceSaveFailed, setVoiceSaveFailed] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBoosting, setIsBoosting] = useState(false);
  const [boostError, setBoostError] = useState<BoostDialogError | null>(null);
  const [boostOpen, setBoostOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const optionsTrigger = useRef<HTMLButtonElement>(null);
  const [lastAvailability, setLastAvailability] = useState(
    DEFAULT_AVAILABILITY_PATTERN,
  );
  const [tease, setTease] = useState<string | null>(null);
  const [previewGradient, setPreviewGradient] = useState<CustomGradient | null>(
    null,
  );
  const [previewAccent, setPreviewAccent] = useState<string | null>(null);
  const [cardTease, setCardTease] = useState<DiscordCardLayout | null>(null);
  const [showPreviewErrors, setShowPreviewErrors] = useState(false);
  const [bumpStatus, setBumpStatus] = useState<
    'idle' | 'bumping' | 'success' | 'cooldown' | 'error'
  >('idle');
  const mobile = useIsMobile();
  const bumpCountdown = useBumpCountdown(bumpReadyAt);
  const bumpLabel = bumpCountdown
    ? t('bumpProfileCooldown', { time: bumpCountdown })
    : t('bumpProfile');
  const bumpDisabled =
    bumpPending || bumpStatus === 'bumping' || bumpCountdown !== null;

  const handleBumpProfile = async () => {
    if (!onBumpProfile || bumpDisabled) return;

    setBumpStatus('bumping');
    try {
      const bumped = await onBumpProfile();
      setBumpStatus(bumped === false ? 'idle' : 'success');
    } catch (error) {
      setBumpStatus(
        error instanceof BumpProfileError && error.status === 429
          ? 'cooldown'
          : 'error',
      );
    }
  };

  const boost = useBoostState(boostedUntil, boostsRemaining);

  const handleBoostProfile = async () => {
    if (!onBoostProfile || isBoosting) return;

    setIsBoosting(true);
    setBoostError(null);

    try {
      const result = await onBoostProfile();
      if (result) boost.start(result);
    } catch (error) {
      setBoostError(
        error instanceof BoostProfileError && error.status === 409
          ? 'boostErrorActive'
          : error instanceof BoostProfileError && error.status === 429
            ? 'boostErrorNone'
            : 'boostError',
      );
    } finally {
      setIsBoosting(false);
    }
  };

  const openBoostDialog = () => {
    setBoostError(null);
    setOptionsOpen(false);
    setBoostOpen(true);
  };

  const tagCap = premium ? PREMIUM_TAG_CAP : FREE_TAG_CAP;
  const previousInitialValues = useRef(initialValues);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: initialValues ?? defaultValues,
  });
  const {
    register,
    handleSubmit,
    control,
    reset,
    resetField,
    setError,
    setValue,
    watch,
    formState: { defaultValues: saved, errors, isDirty, isSubmitting },
  } = form;

  const displayTimezone = watch('displayTimezone');
  const displayAvailability = watch('displayAvailability');
  const allowAnonymousCopy = watch('allowAnonymousCopy');
  const primaryLanguage = watch('primaryLanguage');
  const targetLanguages = watch('targetLanguages') ?? [];
  const country = watch('country');
  const bio = watch('bio');
  const availability = watch('availability');
  const tags = watch('tags') ?? [];
  const timezone = watch('timezone');
  const cardColor = watch('cardColor') ?? DEFAULT_CARD_COLOR;
  const customGradient = watch('customGradient') ?? DEFAULT_CUSTOM_GRADIENT;
  const accentOverride = watch('accentOverride') ?? null;
  const discordCard = watch('discordCard') ?? DEFAULT_DISCORD_CARD;
  const voiceIntroSeconds = watch('voiceIntroSeconds') ?? 0;
  const activeTargetLanguages = useMemo(
    () =>
      targetLanguages.slice(
        0,
        entitlementLimit('profile.targetLanguages', premium),
      ),
    [targetLanguages, premium],
  );
  const activeTags = useMemo(() => tags.slice(0, tagCap), [tags, tagCap]);
  const [pendingVoice, setPendingVoice] = useState<PendingVoiceClip | null>(
    null,
  );
  const [voiceRevision, setVoiceRevision] = useState(0);
  const unsaved = isDirty || Boolean(pendingVoice);

  const restrictedBanner =
    !premium &&
    (Boolean(tease) ||
      (!FREE_CARD_COLORS.some(({ id }) => id === cardColor) &&
        (cardColor !== saved?.cardColor ||
          (cardColor === CUSTOM_CARD_THEME_ID &&
            (customGradient.from !==
              (saved?.customGradient ?? DEFAULT_CUSTOM_GRADIENT).from ||
              customGradient.to !==
                (saved?.customGradient ?? DEFAULT_CUSTOM_GRADIENT).to)))));
  const restrictedAccent =
    !premium &&
    Boolean(
      previewAccent ||
        (accentOverride && accentOverride !== saved?.accentOverride),
    );
  const restrictedCard =
    !premium &&
    (Boolean(cardTease) ||
      (discordCard !== saved?.discordCard &&
        isPremiumDiscordCard(discordCard)));
  const previewError = showPreviewErrors
    ? t('supporterPreviewSaveError')
    : undefined;
  const previewErrors = {
    cardColor: restrictedBanner ? previewError : undefined,
    accentOverride: restrictedAccent ? previewError : undefined,
    discordCard: restrictedCard ? previewError : undefined,
  };

  const effectiveCardColor = premium ? cardColor : (tease ?? cardColor);
  const activeGradient = premium
    ? customGradient
    : (previewGradient ?? customGradient);
  const activeAccent =
    premium || (restrictedAccent && !previewAccent)
      ? accentOverride
      : previewAccent;
  const basePreviewTheme =
    (premium || tease) && effectiveCardColor === CUSTOM_CARD_THEME_ID
      ? getCustomCardTheme(activeGradient)
      : (findCardTheme(effectiveCardColor) ?? getFreeCardTheme(0));
  const previewTheme = activeAccent
    ? { ...basePreviewTheme, accent: activeAccent }
    : basePreviewTheme;
  const autoAccent = basePreviewTheme.accent;
  const previewIsPremiumLook = premium || Boolean(tease || activeAccent);

  const initialTimezone = initialValues?.timezone;
  useEffect(() => {
    if (!initialTimezone) {
      register('timezone');
      resetField('timezone', { defaultValue: detectTimezone() });
    }
  }, [initialTimezone, register, resetField]);

  useEffect(() => {
    if (initialValues && initialValues !== previousInitialValues.current) {
      previousInitialValues.current = initialValues;
      reset(
        {
          ...initialValues,
          timezone: initialValues.timezone || detectTimezone(),
        },
        { keepDirtyValues: true },
      );
    }
  }, [initialValues, reset]);

  const draft = useFormDraft(
    userId ? `polycord:profile:${userId}` : undefined,
    form,
    profileDraftSchema,
  );

  const flagPreviewErrors = () =>
    setShowPreviewErrors(
      restrictedBanner || restrictedAccent || restrictedCard,
    );

  const onSubmit = async (data: ProfileFormValues) => {
    setSessionExpired(false);
    setTagError(null);
    setSaveFailed(false);
    setVoiceSaveFailed(false);
    setDeleteFailed(false);

    flagPreviewErrors();
    if (restrictedBanner || restrictedAccent || restrictedCard) {
      return {
        ...(restrictedBanner ? { cardColor: { type: 'preview' } } : {}),
        ...(restrictedAccent ? { accentOverride: { type: 'preview' } } : {}),
        ...(restrictedCard ? { discordCard: { type: 'preview' } } : {}),
      };
    }

    if (onSubmitProp) {
      try {
        await onSubmitProp(
          data,
          pendingVoice,
          Boolean(saved?.voiceIntroSeconds) && !data.voiceIntroSeconds,
        );
        reset({
          ...data,
          voiceIntroSeconds: pendingVoice?.seconds ?? data.voiceIntroSeconds,
        });
        if (pendingVoice) {
          setPendingVoice((current) =>
            current === pendingVoice ? null : current,
          );
          setVoiceRevision((revision) => revision + 1);
        }
        draft.clear();
      } catch (error) {
        if (error instanceof VoiceIntroSaveError) {
          setVoiceSaveFailed(true);
          return;
        }
        setSessionExpired(error instanceof SessionExpiredError);
        const issues =
          error instanceof FieldValidationError ? error.issues : [];
        const fieldIssues = issues.filter(
          ({ path, message }) =>
            FIELDS_WITH_ERRORS.has(String(path[0])) && t.has(message),
        );
        fieldIssues.forEach(({ path, message }, index) => {
          const name =
            path[0] === 'targetLanguages' ? path.join('.') : String(path[0]);
          setError(
            name as FieldPath<ProfileFormValues>,
            { type: 'server', message },
            { shouldFocus: index === 0 },
          );
        });
        setSaveFailed(
          fieldIssues.length === 0 || fieldIssues.length < issues.length,
        );
        return Object.fromEntries(
          fieldIssues.map(({ path }) => [path[0], { type: 'server' }]),
        ) as FieldErrors<ProfileFormValues>;
      }
    } else {
      reset(data);
      draft.clear();
    }
  };

  const clearColourPreviews = () => {
    setTease(null);
    setPreviewGradient(null);
    setPreviewAccent(null);
  };

  const handleDiscard = () => {
    reset();
    setPendingVoice(null);
    draft.clear();
    setTagInput('');
    setTagError(null);
    setSaveFailed(false);
    setDeleteFailed(false);
    setCardTease(null);
    clearColourPreviews();
    setShowPreviewErrors(false);
    setBumpStatus('idle');
  };

  const handleDeleteProfile = async () => {
    if (!onDeleteProfile || isDeleting) {
      return;
    }

    setTagError(null);
    setSaveFailed(false);
    setDeleteFailed(false);
    setIsDeleting(true);

    try {
      await onDeleteProfile();
      reset();
      draft.clear();
    } catch {
      setDeleteFailed(true);
    } finally {
      setIsDeleting(false);
    }
  };

  const localizedLanguageOptions = languageOptions(locale);
  const localizedCountryOptions = countryOptions(locale);
  const localizedTimezoneOptions = useMemo(
    () => timezoneOptions(timezone),
    [timezone],
  );
  const displayName = userDisplayName ?? t('defaultDisplayName');

  const previewProfile = useMemo<DiscoveryProfile>(() => {
    const getLabel = (
      options: { label: string; value: string }[],
      value?: string,
    ) => options.find((option) => option.value === value)?.label ?? '';

    return {
      id: profileId ?? 'profile-preview',
      displayName,
      discordUsername: userUsername,
      avatarUrl: userAvatarUrl,
      primaryLanguage: primaryLanguage || t('previewPrimaryFallback'),
      targetLanguages: activeTargetLanguages
        .filter((row) => row.language)
        .map((row) => ({
          language: row.language,
          level: row.level || undefined,
        })),
      about: bio,
      tags: activeTags,
      country: getLabel(localizedCountryOptions, country),
      timezone: displayTimezone ? timezone : '',
      allowAnonymousCopy,
      lastBumpedAt,
      boosted: boost.active,
      boostedUntil: boost.boostedUntil,
      premium: previewIsPremiumLook,
      cardTheme: previewTheme,
      availability: displayAvailability
        ? (availability ?? undefined)
        : undefined,
      voiceIntroSeconds:
        pendingVoice?.seconds ??
        (voiceIntroSeconds <=
        entitlementLimit('profile.voiceIntroSeconds', premium)
          ? voiceIntroSeconds
          : 0),
      voiceIntroSrc: pendingVoice?.dataUrl,
    };
  }, [
    allowAnonymousCopy,
    availability,
    bio,
    country,
    boost.active,
    boost.boostedUntil,
    displayName,
    displayAvailability,
    displayTimezone,
    lastBumpedAt,
    localizedCountryOptions,
    premium,
    primaryLanguage,
    previewIsPremiumLook,
    previewTheme,
    t,
    activeTags,
    activeTargetLanguages,
    timezone,
    userAvatarUrl,
    userUsername,
    voiceIntroSeconds,
    pendingVoice,
    profileId,
  ]);

  const discordCardData = useDiscordCardData({
    name: displayName,
    handle: userUsername,
    avatarUrl: userAvatarUrl,
    primaryLanguage,
    targetLanguages: activeTargetLanguages,
    tags: activeTags,
    availability: displayAvailability ? availability : undefined,
    country,
    timezone: displayTimezone ? timezone : undefined,
  });
  const discordCardTheme = useMemo(
    () => discordCardVars(previewTheme.banner, previewTheme.accent),
    [previewTheme.banner, previewTheme.accent],
  );

  const tagsSchemaError = errors.tags?.message
    ? t(errors.tags.message as string, { cap: tagCap })
    : null;
  const tagsError = tagError ?? tagsSchemaError;
  const bannerError =
    (saveFailed ? t('saveError') : null) ??
    (voiceSaveFailed ? t('voiceIntroPublishError') : null) ??
    (deleteFailed ? t('deleteError') : null);

  const tagEditor = (
    <Controller
      name="tags"
      control={control}
      render={({ field }) => {
        const currentTags = field.value ?? NO_TAGS;

        const handleAddTag = (rawTag: string) => {
          const newTag = resolveTag(rawTag);

          if (!newTag) return;
          if (newTag.length < 2) {
            setTagError(t('tagTooShort'));
            return;
          }
          if (newTag.length > 20 && !isDefaultTagId(newTag)) {
            setTagError(t('tagTooLong'));
            return;
          }
          if (currentTags.length >= tagCap) {
            setTagError(t('maxTags', { cap: tagCap }));
            return;
          }
          if (
            currentTags.some(
              (tag) => tag.toLowerCase() === newTag.toLowerCase(),
            )
          ) {
            setTagError(t('duplicateTag'));
            return;
          }

          setTagError(null);
          field.onChange([...currentTags, newTag]);
          setTagInput('');
        };

        const handleMoveTag = (from: number, to: number) => {
          const reordered = [...currentTags];
          reordered.splice(to, 0, ...reordered.splice(from, 1));
          field.onChange(reordered);
        };

        const stopDraggingTag = () => {
          draggedTagIndex.current = null;
          setDraggingTag(false);
        };

        const handleRemoveTag = (indexToRemove: number) => {
          field.onChange(
            currentTags.filter((_, index) => index !== indexToRemove),
          );
        };

        return (
          <FormGroup className="group/tags">
            <Label htmlFor={tagsInputId}>{t('tagsLabel')}</Label>
            {currentTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-background-darker p-2.5">
                {currentTags.slice(0, tagCap).map((tag, index) => (
                  <span
                    key={tag}
                    data-tag-index={index}
                    className={`touch-none select-none ${draggingTag ? 'cursor-grabbing' : 'cursor-grab'}`}
                    onPointerDown={(event) => {
                      if ((event.target as HTMLElement).closest('button')) {
                        return;
                      }
                      event.currentTarget.setPointerCapture(event.pointerId);
                      draggedTagIndex.current = index;
                      setDraggingTag(true);
                    }}
                    onPointerMove={(event) => {
                      if (draggedTagIndex.current === null) return;
                      const target = document
                        .elementFromPoint(event.clientX, event.clientY)
                        ?.closest<HTMLElement>('[data-tag-index]');
                      const to = Number(target?.dataset.tagIndex);
                      if (!target || to === draggedTagIndex.current) return;
                      handleMoveTag(draggedTagIndex.current, to);
                      draggedTagIndex.current = to;
                    }}
                    onPointerUp={stopDraggingTag}
                    onPointerCancel={stopDraggingTag}
                  >
                    <Chip
                      label={tagLabel(tag, locale)}
                      onRemove={() => handleRemoveTag(index)}
                      removeLabel={t('removeTag', {
                        tag: tagLabel(tag, locale),
                      })}
                    />
                  </span>
                ))}
              </div>
            )}
            {currentTags.length > tagCap && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {currentTags.slice(tagCap).map((tag, offset) => (
                  <Chip
                    key={tag}
                    label={tagLabel(tag, locale)}
                    onRemove={() => handleRemoveTag(tagCap + offset)}
                    removeLabel={t('removeTag', {
                      tag: tagLabel(tag, locale),
                    })}
                    className="opacity-60"
                  />
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <TagAutocomplete
                key={userId}
                id={tagsInputId}
                value={tagInput}
                onValueChange={setTagInput}
                selected={currentTags}
                onAdd={handleAddTag}
                placeholder={t('tagsPlaceholder')}
                error={!!tagsError}
                suggestOnFocus={mobile !== false}
                suppressed={tagBrowsing}
                inputRef={tagInputRef}
              />
              <button
                type="button"
                onClick={() => handleAddTag(tagInput)}
                aria-label={t('addTag')}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-primary-light focus-visible:bg-primary-light active:scale-[0.98]"
              >
                <MdAdd size={20} />
              </button>
            </div>
            <FieldError id={`${tagsInputId}-error`}>{tagsError}</FieldError>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: keeps focus in the tag field while the panel is clicked */}
            <div
              className={
                mobile !== false || tagBrowsing
                  ? 'order-1'
                  : tagInput.trim()
                    ? 'hidden'
                    : 'order-1 hidden group-focus-within/tags:block'
              }
              onMouseDown={(event) => event.preventDefault()}
            >
              <FindMoreTags
                selected={currentTags}
                limit={tagCap}
                onAdd={handleAddTag}
                onChange={(tags) => {
                  setTagError(null);
                  field.onChange(tags);
                }}
                browsing={tagBrowsing}
                onBrowsingChange={browseTags}
                filter={tagInput}
              />
            </div>
            <p className="text-[12px] text-subtle md:order-2">
              {t('tagCounterHint', {
                count: Math.min(currentTags.length, tagCap),
                cap: tagCap,
              })}
            </p>
            {!premium && currentTags.length >= FREE_TAG_CAP && (
              <p className="text-[13px] text-muted leading-relaxed">
                {t.rich('tagCapUpsell', {
                  freeCap: FREE_TAG_CAP,
                  premiumCap: PREMIUM_TAG_CAP,
                  strong: (chunks) => (
                    <strong className="font-semibold text-foreground">
                      {chunks}
                    </strong>
                  ),
                })}
              </p>
            )}
          </FormGroup>
        );
      }}
    />
  );

  const voiceEditor = (
    <Controller
      name="voiceIntroSeconds"
      control={control}
      render={({ field }) => (
        <VoiceIntroEditor
          premium={premium}
          profileId={profileId}
          voiceSeconds={field.value ?? 0}
          revision={voiceRevision}
          pending={pendingVoice}
          saving={isSubmitting}
          onPendingChange={setPendingVoice}
          onRemove={() => field.onChange(0)}
        />
      )}
    />
  );

  const availabilityEditor = (
    <Controller
      name="availability"
      control={control}
      render={({ field }) => (
        <AvailabilityEditor
          value={field.value}
          onChange={field.onChange}
          lastPattern={lastAvailability}
          onLastPatternChange={setLastAvailability}
          disabled={!timezone}
        />
      )}
    />
  );

  const cardStylePicker = (
    <Controller
      name="cardColor"
      control={control}
      render={({ field }) => (
        <CardColorPicker
          value={field.value ?? DEFAULT_CARD_COLOR}
          onChange={field.onChange}
          premium={premium}
          tease={tease}
          onTease={setTease}
          customGradient={activeGradient}
          accentOverride={activeAccent}
          autoAccent={autoAccent}
          bannerError={previewErrors.cardColor}
          accentError={previewErrors.accentOverride}
          onCustomGradient={(gradient) =>
            premium
              ? setValue('customGradient', gradient, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              : setPreviewGradient(gradient)
          }
          onAccentOverride={(color) => {
            if (premium) {
              setValue('accentOverride', color, {
                shouldDirty: true,
                shouldValidate: true,
              });
            } else {
              setPreviewAccent(color);
              if (!color && accentOverride !== (saved?.accentOverride ?? null))
                setValue('accentOverride', saved?.accentOverride ?? null, {
                  shouldDirty: true,
                });
            }
          }}
        />
      )}
    />
  );

  const bumpMessage =
    bumpStatus === 'success'
      ? t('bumpSuccess')
      : bumpStatus === 'cooldown'
        ? t('bumpCooldown')
        : bumpStatus === 'error'
          ? t('bumpError')
          : null;

  const statusMessage = bannerError ? (
    <Notice tone="error">{bannerError}</Notice>
  ) : bumpMessage ? (
    <Notice tone={bumpStatus === 'success' ? 'info' : 'error'}>
      {bumpMessage}
    </Notice>
  ) : null;

  const draftNotice = userId ? (
    <DraftNotice {...draft} sessionExpired={sessionExpired} />
  ) : null;

  const menuItems: ActionSheetItem[] = [
    onBumpProfile && {
      key: 'bump',
      icon: MdArrowUpward,
      label: bumpLabel,
      disabled: bumpDisabled,
      onSelect: handleBumpProfile,
    },
    premium &&
      onBoostProfile && {
        key: 'boost',
        icon: MdBolt,
        label: t('boostProfile'),
        value: boost.active ? t('boostMenuActive') : undefined,
        valueActive: boost.active,
        onSelect: openBoostDialog,
      },
    onViewPublicProfile && {
      key: 'view',
      icon: MdVisibility,
      label: t('viewPublicProfile'),
      onSelect: onViewPublicProfile,
    },
    onViewSaved && {
      key: 'saved',
      icon: MdBookmarkBorder,
      label: t('savedProfiles'),
      onSelect: onViewSaved,
    },
    onDeleteProfile && {
      key: 'delete',
      icon: MdDeleteOutline,
      label: isDeleting ? t('deletingProfile') : t('deleteProfile'),
      danger: true,
      disabled: isDeleting,
      onSelect: () => setDeleteOpen(true),
    },
  ].filter((item) => item !== undefined && item !== false);

  const boostDialog =
    premium && onBoostProfile ? (
      <BoostDialog
        open={boostOpen}
        onOpenChange={setBoostOpen}
        active={boost.active}
        boostedUntil={boost.boostedUntil}
        remaining={boost.remaining}
        boosting={isBoosting}
        error={boostError}
        onBoost={handleBoostProfile}
      />
    ) : null;

  const deleteDialog = onDeleteProfile ? (
    <ConfirmDialog
      open={deleteOpen}
      onOpenChange={setDeleteOpen}
      title={t('deleteProfile')}
      description={t('deleteProfileConfirmation')}
      cancelLabel={t('deleteProfileCancel')}
      confirmLabel={t('deleteProfile')}
      returnFocus={optionsTrigger}
      onConfirm={handleDeleteProfile}
    />
  ) : null;

  if (mobile) {
    return (
      <>
        <MobileCardEditor
          autoGuide={isCreate}
          form={form}
          onSubmit={onSubmit}
          onInvalidSubmit={flagPreviewErrors}
          onDiscard={handleDiscard}
          voiceDirty={Boolean(pendingVoice)}
          previewErrors={previewErrors}
          premium={premium}
          premiumLook={previewIsPremiumLook}
          theme={previewTheme}
          displayName={displayName}
          userAvatarUrl={userAvatarUrl}
          previewProfile={previewProfile}
          statusMessage={statusMessage}
          draftNotice={draftNotice}
          menuItems={menuItems}
          optionsTrigger={optionsTrigger}
          cardStylePicker={cardStylePicker}
          voiceEditor={voiceEditor}
          availabilityEditor={availabilityEditor}
          tagEditor={tagEditor}
          discordCardData={discordCardData}
          discordCardTheme={discordCardTheme}
          discordCardTease={cardTease}
          onDiscordCardTease={setCardTease}
          submitLabel={mobileSubmitIdleLabel}
          submittingLabel={submittingLabel}
        />
        {boostDialog}
        {deleteDialog}
      </>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, flagPreviewErrors)}
      className={`${pageContainerClass} ${
        mobile === null ? 'max-md:invisible' : ''
      }`}
    >
      <ReturnLink />
      <div
        className={`${pageHeaderClass} flex items-end justify-between gap-5`}
      >
        <div className="min-w-0">
          <h1 className={pageTitleClass}>
            {isCreate ? t('createTitle') : t('editProfile')}
          </h1>
        </div>

        {onBumpProfile ||
        onBoostProfile ||
        onViewPublicProfile ||
        onDeleteProfile ? (
          <Popover.Root open={optionsOpen} onOpenChange={setOptionsOpen}>
            <Popover.Trigger asChild>
              <button
                ref={optionsTrigger}
                type="button"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background-dark text-soft transition-colors hover:bg-background-darker hover:text-foreground focus-visible:bg-background-darker focus-visible:text-foreground"
                aria-label={t('profileOptions')}
              >
                <MdMoreVert size={20} />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                aria-label={t('profileOptions')}
                className={`${menuContentClass} w-[220px]`}
                side="bottom"
                align="end"
                sideOffset={6}
                onCloseAutoFocus={(event) => {
                  if (boostOpen || deleteOpen) event.preventDefault();
                }}
              >
                <div className="flex flex-col">
                  {onBumpProfile ? (
                    <MenuItem
                      icon={MdArrowUpward}
                      onClick={handleBumpProfile}
                      disabled={bumpDisabled}
                    >
                      {bumpLabel}
                    </MenuItem>
                  ) : null}
                  {premium && onBoostProfile ? (
                    <MenuItem icon={MdBolt} onClick={openBoostDialog}>
                      {t('boostProfile')}
                      {boost.active ? (
                        <span className="ml-auto inline-flex h-5 items-center rounded-full bg-primary-darker px-2 font-bold text-[10.5px] text-primary-light uppercase tracking-[0.06em]">
                          {t('boostMenuActive')}
                        </span>
                      ) : null}
                    </MenuItem>
                  ) : null}
                  {onViewPublicProfile ? (
                    <MenuItem icon={MdVisibility} onClick={onViewPublicProfile}>
                      {t('viewPublicProfile')}
                    </MenuItem>
                  ) : null}
                  {onDeleteProfile ? (
                    <>
                      <div className={menuDividerClass} />
                      <MenuItem
                        icon={MdDeleteOutline}
                        danger
                        disabled={isDeleting}
                        onClick={() => setDeleteOpen(true)}
                      >
                        {isDeleting ? t('deletingProfile') : t('deleteProfile')}
                      </MenuItem>
                    </>
                  ) : null}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        ) : null}
      </div>

      {userId ? (
        <DraftNotice
          {...draft}
          stored={false}
          sessionExpired={sessionExpired}
        />
      ) : null}
      <fieldset
        disabled={!draft.ready}
        className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="flex min-w-0 flex-col gap-5">
          {statusMessage}

          <SectionCard
            title={t('languageProfile')}
            description={t('languageProfileDescription')}
          >
            <FormGroup>
              <Label htmlFor="primaryLanguage" required>
                {t('primaryLanguageLabel')}
              </Label>
              <Controller
                name="primaryLanguage"
                control={control}
                render={({ field }) => (
                  <Combobox
                    {...field}
                    id="primaryLanguage"
                    value={field.value || ''}
                    onValueChange={field.onChange}
                    options={localizedLanguageOptions}
                    filter={searchOptions}
                    placeholder={t('languageSelectPlaceholder')}
                    error={!!errors.primaryLanguage}
                  />
                )}
              />
              {errors.primaryLanguage && (
                <FieldError id="primaryLanguage-error">
                  {t(errors.primaryLanguage.message as string)}
                </FieldError>
              )}
            </FormGroup>

            <TargetLanguagesEditor control={control} premium={premium} />

            <FormGroup>
              <Label htmlFor="country">{t('countryLabel')}</Label>
              <Controller
                name="country"
                control={control}
                render={({ field }) => (
                  <Combobox
                    {...field}
                    id="country"
                    value={field.value || ''}
                    onValueChange={field.onChange}
                    options={localizedCountryOptions}
                    filter={searchOptions}
                    placeholder={t('countryPlaceholder')}
                    error={!!errors.country}
                  />
                )}
              />
              {errors.country && (
                <FieldError id="country-error">
                  {t(errors.country.message as string)}
                </FieldError>
              )}
            </FormGroup>

            <FormGroup>
              <Label htmlFor={timezoneId}>{t('timezoneLabel')}</Label>
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <Combobox
                    {...field}
                    id={timezoneId}
                    value={field.value || ''}
                    onValueChange={field.onChange}
                    options={localizedTimezoneOptions}
                    placeholder={t('timezonePlaceholder')}
                    error={!!errors.timezone}
                  />
                )}
              />
              {errors.timezone && (
                <FieldError id={`${timezoneId}-error`}>
                  {errors.timezone.message}
                </FieldError>
              )}
            </FormGroup>
          </SectionCard>

          <SectionCard
            title={t('aboutMe')}
            description={t('aboutMeDescription')}
          >
            {availabilityEditor}

            <FormGroup>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={bioId}>{t('bioLabel')}</Label>
                <BioCounter bio={bio} />
              </div>
              <TextArea
                id={bioId}
                rows={4}
                {...register('bio')}
                placeholder={t('bioPlaceholder')}
                error={!!errors.bio}
              />
              {errors.bio && (
                <FieldError id={`${bioId}-error`}>
                  {t(errors.bio.message as string)}
                </FieldError>
              )}
            </FormGroup>

            {tagEditor}

            {voiceEditor}
          </SectionCard>

          <SectionCard title={t('cardStyle')}>{cardStylePicker}</SectionCard>

          <SectionCard
            title={t('discordCardTitle')}
            description={t('discordCardDescription')}
          >
            <Controller
              name="discordCard"
              control={control}
              render={({ field }) => (
                <DiscordCardPicker
                  value={field.value ?? DEFAULT_DISCORD_CARD}
                  onChange={field.onChange}
                  premium={premium}
                  tease={premium ? null : cardTease}
                  onTease={setCardTease}
                  data={discordCardData}
                  vars={discordCardTheme}
                  error={
                    previewErrors.discordCard ??
                    (errors.discordCard?.message
                      ? t(errors.discordCard.message as string)
                      : undefined)
                  }
                />
              )}
            />
          </SectionCard>

          <SectionCard
            title={t('privacySettings')}
            description={t('privacySettingsDescription')}
          >
            <div className="flex flex-col gap-2.5">
              <SettingsRow
                label={t('makeProfilePublicLabel')}
                info={t('makeProfilePublicDescription')}
              >
                <Controller
                  name="isPublic"
                  control={control}
                  render={({ field }) => (
                    <Toggle
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t('makeProfilePublicLabel')}
                    />
                  )}
                />
              </SettingsRow>

              <SettingsRow
                label={t('allowAnonymousCopyingLabel')}
                info={t('allowAnonymousCopyingDescription')}
              >
                <Controller
                  name="allowAnonymousCopy"
                  control={control}
                  render={({ field }) => (
                    <Toggle
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t('allowAnonymousCopyingLabel')}
                    />
                  )}
                />
              </SettingsRow>

              <SettingsRow label={t('displayTimezoneLabel')}>
                <Controller
                  name="displayTimezone"
                  control={control}
                  render={({ field }) => (
                    <Toggle
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t('displayTimezoneLabel')}
                    />
                  )}
                />
              </SettingsRow>

              <SettingsRow label={t('displayAvailabilityLabel')}>
                <Controller
                  name="displayAvailability"
                  control={control}
                  render={({ field }) => (
                    <Toggle
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t('displayAvailabilityLabel')}
                    />
                  )}
                />
              </SettingsRow>
            </div>
          </SectionCard>

          {unsaved ? (
            <div className="sticky bottom-[calc(var(--dock-space,0px)+20px)] z-[6] flex flex-col gap-3 rounded-[18px] border border-line bg-background-darker px-5 py-3 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className="text-[13px] text-primary-light">
                {t('unsavedChanges')}
              </span>
              <div className="flex shrink-0 items-center justify-end gap-2 whitespace-nowrap">
                <Button
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={isSubmitting}
                  className="h-10"
                >
                  {t('discard')}
                </Button>
                <Button type="submit" disabled={isSubmitting} className="h-10">
                  {isSubmitting ? submittingLabel : submitIdleLabel}
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-6">
          <div className="flex flex-col gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
              <MdVisibility size={15} className="text-primary" />
              {t('livePreview')}
            </span>
            <ProfileCard
              profile={previewProfile}
              variant="preview"
              bioFallback={t('previewBioFallback')}
              emptyTagsLabel={t('previewNoTags')}
            />

            {premium && stats ? (
              <div className="mt-2 flex flex-col gap-3 rounded-3xl bg-background-dark p-5 shadow-xl">
                <span className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
                  {t('insightsTitle')}
                </span>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-background-darker px-2 py-3">
                    <p className="font-bold text-[20px] text-foreground">
                      {stats.views30d}
                    </p>
                    <p className="mt-0.5 text-[11px] text-subtle">
                      {t('insightsViews')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-background-darker px-2 py-3">
                    <p className="font-bold text-[20px] text-foreground">
                      {stats.copies30d}
                    </p>
                    <p className="mt-0.5 text-[11px] text-subtle">
                      {t('insightsCopies')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-background-darker px-2 py-3">
                    <p className="font-bold text-[20px] text-foreground">
                      {stats.shares30d}
                    </p>
                    <p className="mt-0.5 text-[11px] text-subtle">
                      {t('insightsShares')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-background-darker px-2 py-3">
                    <p className="font-bold text-[20px] text-foreground">
                      {stats.saves}
                    </p>
                    <p className="mt-0.5 text-[11px] text-subtle">
                      {t('insightsSaves')}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            {!premium && initialValues ? (
              <div className="mt-2 flex flex-col gap-2 rounded-3xl bg-background-dark p-5 shadow-xl">
                <span className="flex items-center gap-2 font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
                  {t('insightsTitle')}
                  <span className="inline-flex items-center rounded-full bg-overlay px-[9px] py-0.5 font-bold text-[10.5px] text-soft uppercase tracking-[0.05em]">
                    {t('voiceIntroPremiumTag')}
                  </span>
                </span>
                <p className="text-[13px] text-muted">{t('insightsUpsell')}</p>
              </div>
            ) : null}
          </div>
        </aside>
      </fieldset>
      {boostDialog}
      {deleteDialog}
    </form>
  );
};
