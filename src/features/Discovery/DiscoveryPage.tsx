'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MdClose } from 'react-icons/md';
import { siteContainerClass } from '@/components/Container';
import { FilterBar } from '@/components/Filter';
import { ToastStack } from '@/components/Toast';
import type { AvailabilityPattern } from '@/constants/availability';
import type { DiscoverySponsors } from '@/constants/sponsors';
import type { CasePreview } from '@/features/Admin/CaseShell';
import { prefetchCase } from '@/features/Admin/caseCache';
import type { ModState, StaffRole } from '@/features/Admin/types';
import { notifyUsernameCopied } from '@/features/Inbox/notificationRequests';
import { useNavigationBump } from '@/features/Navigation/NavigationBump';
import { DISCOVERY_RETURN_KEY } from '@/features/Navigation/ReturnLink';
import {
  useRouteProgress,
  useRouteProgressRouter,
} from '@/features/Navigation/RouteProgress';
import { UrlObserver } from '@/features/Navigation/UrlObserver';
import { profileSheetStore } from '@/features/Profile/profileSheetStore';
import { profileDraftSchema } from '@/features/Profile/schema';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useToastStack } from '@/hooks/useToast';
import { copyText } from '@/lib/clipboard';
import { discoveryCache } from './discoveryCache';
import {
  DISCOVERY_PAGE_SIZE,
  type DiscoveryData,
  discoveryGroupSizes,
} from './discoveryData';
import {
  applyDiscoveryFilters,
  type DiscoveryFilterValues,
  useDiscoveryFilterDefs,
} from './discoveryFilters';
import { useDiscoveryLayout } from './discoveryLayout';
import { applyDiscoverySearch } from './discoverySearch';
import {
  applyDiscoverySort,
  type DiscoverySortValue,
  SORT_OPTIONS,
} from './discoverySort';
import {
  applyTagFilter,
  buildTagCounts,
  MAX_SELECTED_TAGS,
  rankByTagMatches,
} from './discoveryTags';
import {
  buildDiscoveryQuery,
  MAX_STACK_PAGES,
  parseDiscoveryState,
} from './discoveryUrlState';
import type { DiscoveryViewer } from './discoveryViewer';
import { LayoutMenu } from './LayoutMenu';
import {
  beginGridLoad,
  finishLoadTrace,
  markControlsReady,
  traceDiscoveryRequest,
} from './loadTrace';
import {
  BackToTop,
  type FilterDraft,
  FilterSheet,
  SortSheet,
} from './MobileFilters';
import { Pagination } from './Pagination';
import type { DiscoveryProfile } from './ProfileCard';
import { ProfileGridSkeleton } from './ProfileGridSkeleton';
import { recordProfileShare } from './profileShareRequest';
import { SearchBar } from './SearchBar';
import { SortMenu } from './SortMenu';
import { SponsorBanner } from './Sponsored';
import {
  blockedProfileIds,
  blockProfileRequest,
  ReportProfileError,
  type ReportReason,
  reportProfileRequest,
} from './safetyRequests';
import { saveProfileRequest } from './saveProfileRequest';
import { buildPublicProfileUrl } from './shareProfile';
import { useDiscoverySkeleton } from './skeletonContext';
import { type AppliedFilter, TagCloud } from './TagCloud';

const ProfileGridLoading = () =>
  useDiscoverySkeleton() ? <ProfileGridSkeleton /> : null;

const ProfileGrid = dynamic(
  () => {
    beginGridLoad();
    return import('./ProfileGrid').then((module) => module.ProfileGrid);
  },
  {
    loading: ProfileGridLoading,
  },
);
const preloadModeration = () => {
  void import('@/features/Admin/TakeActionPanel');
  void import('@/features/Admin/MobileTakeAction');
};
const MobileTakeAction = dynamic(() =>
  import('@/features/Admin/MobileTakeAction').then(
    (module) => module.MobileTakeAction,
  ),
);
const TakeActionPanel = dynamic(() =>
  import('@/features/Admin/TakeActionPanel').then(
    (module) => module.TakeActionPanel,
  ),
);
const ReportDialog = dynamic(() =>
  import('./ReportDialog').then((module) => module.ReportDialog),
);

const EMPTY_PROFILES: DiscoveryProfile[] = [];
const SPONSORED_SLOT = 4;

const withoutBlocked = (profiles: DiscoveryProfile[]) =>
  profiles.filter(({ id }) => !blockedProfileIds.has(id));

type DiscoveryPageProps = {
  userId?: string;
  authError?: string;
  feedError?: boolean;
  isLoading?: boolean;
  fetchOnMount?: boolean;
  isLoggedIn: boolean;
  locale: string;
  needsOnboarding?: boolean;
  profiles?: DiscoveryProfile[];
  discoveryData?: DiscoveryData;
  savedProfileIds?: string[];
  currentProfileId?: string;
  bumpReadyAt?: string;
  viewerTimezone?: string;
  viewerAvailability?: AvailabilityPattern | null;
  userAvatarUrl?: string;
  staff?: { meId: string; role: StaffRole };
  sponsors?: DiscoverySponsors | null;
  onViewer?: (viewer: DiscoveryViewer) => void;
};

const BUMP_TOAST_DURATION = 4000;

type ProfileDraft = {
  primaryLanguage?: string;
  targetLanguages?: { language?: string; level?: string }[];
  bio?: string;
  country?: string;
  tags?: string[];
};

const REQUIRED_PROFILE_FIELDS = [
  'primaryLanguage',
  'targetLanguage',
  'bio',
] as const;

const onboardingFieldLabelKeys: Record<
  (typeof REQUIRED_PROFILE_FIELDS)[number],
  string
> = {
  primaryLanguage: 'onboardingFieldPrimaryLanguage',
  targetLanguage: 'onboardingFieldTargetLanguage',
  bio: 'onboardingFieldBio',
};

const getMissingRequiredFields = (draft: ProfileDraft) => {
  const missing: (typeof REQUIRED_PROFILE_FIELDS)[number][] = [];
  if (!draft.primaryLanguage) missing.push('primaryLanguage');
  const firstTarget = draft.targetLanguages?.[0];
  if (!firstTarget?.language || !firstTarget?.level)
    missing.push('targetLanguage');
  if (!draft.bio) missing.push('bio');
  return missing;
};

const getProfileCompletion = (draft: ProfileDraft) => {
  const missingCount = getMissingRequiredFields(draft).length;
  const completedRequired = REQUIRED_PROFILE_FIELDS.length - missingCount;
  const optionalBoost = [draft.country, ...(draft.tags ?? [])].filter(
    Boolean,
  ).length;

  return Math.min(
    100,
    Math.round(
      ((completedRequired + Math.min(optionalBoost, 2)) /
        (REQUIRED_PROFILE_FIELDS.length + 2)) *
        100,
    ),
  );
};

export const DiscoveryPage = ({
  userId,
  authError,
  feedError = false,
  isLoading = false,
  fetchOnMount = false,
  isLoggedIn,
  locale,
  needsOnboarding = false,
  profiles = EMPTY_PROFILES,
  discoveryData,
  savedProfileIds,
  currentProfileId,
  bumpReadyAt,
  viewerTimezone,
  viewerAvailability,
  staff,
  sponsors,
  onViewer,
}: DiscoveryPageProps) => {
  const router = useRouteProgressRouter();
  const { navigate } = useRouteProgress();
  const pathname = usePathname();
  const [urlQuery, setUrlQuery] = useState<string | null>(null);
  const lastWrittenQuery = useRef<string | null>(null);
  const [queryAuthError, setQueryAuthError] = useState<string>();
  const remote = fetchOnMount || Boolean(discoveryData);
  const t = useTranslations('Discovery');
  const skeleton = useDiscoverySkeleton();
  const mobile = useIsMobile();
  const [layout, setLayout] = useDiscoveryLayout();
  const viewerHasAvailability = Boolean(viewerAvailability);
  const viewerContext = useMemo(
    () => ({
      availability: viewerAvailability ?? undefined,
      timezone: viewerTimezone,
    }),
    [viewerAvailability, viewerTimezone],
  );
  const filterDefs = useDiscoveryFilterDefs({ viewerHasAvailability });
  const sortOptions = useMemo(
    () =>
      viewerHasAvailability
        ? SORT_OPTIONS
        : SORT_OPTIONS.filter((option) => option !== 'overlap-desc'),
    [viewerHasAvailability],
  );
  const settleRequest = useRef<(() => void) | null>(null);
  const barSettle = useRef<(() => void) | null>(null);
  const [awaitingResults, setAwaitingResults] = useState(false);
  const [initialState] = useState(() =>
    parseDiscoveryState(new URLSearchParams()),
  );
  const [filterValues, setFilterValues] = useState<DiscoveryFilterValues>(
    initialState.filterValues,
  );
  const [searchQuery, setSearchQuery] = useState(initialState.searchQuery);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    initialState.selectedTags,
  );
  const [matchAllTags, setMatchAllTags] = useState(initialState.matchAllTags);
  const [sortValue, setSortValue] = useState<DiscoverySortValue>(
    initialState.sortValue,
  );
  const [page, setPage] = useState(initialState.page);
  const [remoteData, setRemoteData] = useState(discoveryData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refilling, setRefilling] = useState(false);
  const refillRef = useRef<AbortController | null>(null);
  const requestUrlRef = useRef('');
  const [refreshFailed, setRefreshFailed] = useState(feedError);
  const requestRef = useRef<AbortController | null>(null);
  const leaving = useRef(false);
  const [draft, setDraft] = useState<ProfileDraft>({});
  const [isPromptDismissed, setIsPromptDismissed] = useState(false);
  const [profileItems, setProfileItems] = useState(() =>
    withoutBlocked(profiles),
  );
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    name?: string;
  } | null>(null);
  const [moderationOverrides, setModerationOverrides] = useState<
    Record<string, ModState>
  >({});
  const [moderationTarget, setModerationTarget] = useState<{
    id: string;
    name: string;
    trigger: HTMLElement | null;
    preview: CasePreview;
  } | null>(null);
  const { toasts, addToast, dismissToast } = useToastStack();

  useEffect(() => {
    void import('./ProfileGrid');
  }, []);

  const isStaff = Boolean(staff);
  useEffect(() => {
    if (!isStaff) return;
    if (!('requestIdleCallback' in window)) {
      const timer = setTimeout(preloadModeration, 2000);
      return () => clearTimeout(timer);
    }
    const idle = window.requestIdleCallback(preloadModeration, {
      timeout: 5000,
    });
    return () => window.cancelIdleCallback(idle);
  }, [isStaff]);

  useEffect(() => {
    setProfileItems(withoutBlocked(profiles));
  }, [profiles]);

  useEffect(() => {
    if (!needsOnboarding || !userId) {
      setDraft({});
      return;
    }
    try {
      const rawDraft = sessionStorage.getItem(`polycord:profile:${userId}`);
      const parsed = profileDraftSchema.safeParse(
        rawDraft ? JSON.parse(rawDraft) : {},
      );
      setDraft(parsed.success ? parsed.data : {});
    } catch {
      setDraft({});
    }
  }, [needsOnboarding, userId]);

  const promptDismissedKey = `polycord:onboarding-prompt-dismissed:${userId}`;

  useLayoutEffect(() => {
    try {
      setIsPromptDismissed(sessionStorage.getItem(promptDismissedKey) === '1');
    } catch {}
  }, [promptDismissedKey]);

  const dismissPrompt = () => {
    setIsPromptDismissed(true);
    try {
      sessionStorage.setItem(promptDismissedKey, '1');
    } catch {}
  };

  const missingRequiredFields = useMemo(
    () => getMissingRequiredFields(draft),
    [draft],
  );

  const completion = useMemo(() => getProfileCompletion(draft), [draft]);

  const tagCounts = useMemo(
    () => remoteData?.tags ?? buildTagCounts(profileItems),
    [remoteData, profileItems],
  );

  const hasActiveFilters = useMemo(
    () =>
      searchQuery.trim().length > 0 ||
      selectedTags.length > 0 ||
      Object.values(filterValues).some((value) =>
        Array.isArray(value) ? value.length > 0 : Boolean(value),
      ),
    [filterValues, searchQuery, selectedTags],
  );

  const filteredProfiles = useMemo(
    () =>
      remoteData
        ? profileItems
        : rankByTagMatches(
            applyDiscoverySort(
              applyTagFilter(
                applyDiscoverySearch(
                  applyDiscoveryFilters(
                    profileItems,
                    filterValues,
                    viewerContext,
                  ),
                  searchQuery,
                  locale,
                ),
                selectedTags,
                matchAllTags,
              ),
              sortValue,
              viewerContext,
            ),
            selectedTags,
            matchAllTags,
            sortValue,
          ),
    [
      profileItems,
      filterValues,
      searchQuery,
      locale,
      selectedTags,
      matchAllTags,
      sortValue,
      viewerContext,
      remoteData,
    ],
  );

  const totalResults = remoteData?.total ?? filteredProfiles.length;
  const groupSizes =
    remoteData?.groupSizes ?? discoveryGroupSizes([], totalResults);
  const totalPages = Math.max(1, groupSizes.length);
  const safePage = Math.min(page, totalPages);
  const stacked = mobile === true;
  const pageItems = useMemo(
    () =>
      remoteData
        ? profileItems
        : filteredProfiles.slice(
            stacked ? 0 : (safePage - 1) * DISCOVERY_PAGE_SIZE,
            safePage * DISCOVERY_PAGE_SIZE,
          ),
    [filteredProfiles, safePage, remoteData, profileItems, stacked],
  );
  const displayedItems = useMemo(
    () =>
      Object.keys(moderationOverrides).length
        ? pageItems.map((profile) =>
            moderationOverrides[profile.id]
              ? { ...profile, moderation: moderationOverrides[profile.id] }
              : profile,
          )
        : pageItems,
    [pageItems, moderationOverrides],
  );
  const sponsorCards = sponsors?.cards ?? [];
  const sponsoredSlot = (start: number, size: number) =>
    Math.min(start + Math.min(SPONSORED_SLOT, size), displayedItems.length);
  const sponsored = !sponsorCards.length
    ? []
    : stacked
      ? groupSizes
          .slice(0, Math.min(safePage, sponsorCards.length))
          .map((size, batch) => ({
            index: sponsoredSlot(
              groupSizes.slice(0, batch).reduce((sum, value) => sum + value, 0),
              size,
            ),
            sponsor: sponsorCards[batch],
          }))
      : [
          {
            index: sponsoredSlot(0, displayedItems.length),
            sponsor: sponsorCards[(safePage - 1) % sponsorCards.length],
          },
        ];
  const stackPending =
    stacked &&
    pageItems.length <
      groupSizes.slice(0, safePage).reduce((sum, size) => sum + size, 0);

  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const skipInitialRefresh = useRef(
    Boolean(discoveryData) && !feedError && !discoveryCache.populated(),
  );
  const serverRendered = useRef(Boolean(discoveryData) && !feedError);
  const hasLoaded = useRef(Boolean(discoveryData));
  const appliedUrl = useRef<string | null>(null);
  const unmounting = useRef(false);
  useEffect(
    () => () => {
      unmounting.current = true;
    },
    [],
  );
  const receiveQuery = useCallback((query: string) => {
    if (lastWrittenQuery.current === query) {
      lastWrittenQuery.current = null;
      return;
    }
    lastWrittenQuery.current = null;
    const params = new URLSearchParams(query);
    const state = parseDiscoveryState(params);
    requestRef.current?.abort();
    setFilterValues(state.filterValues);
    setSearchQuery(state.searchQuery);
    setDebouncedSearch(state.searchQuery);
    setSelectedTags(state.selectedTags);
    setMatchAllTags(state.matchAllTags);
    setSortValue(state.sortValue);
    setPage(state.page);
    setQueryAuthError(params.get('authError') ?? undefined);
    setUrlQuery(query);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const discoveryState = {
    filterValues,
    searchQuery: debouncedSearch,
    selectedTags,
    matchAllTags,
    sortValue,
    page,
  };

  const query = buildDiscoveryQuery(discoveryState);
  const requestUrl = `/api/discovery?${query}&locale=${locale}${stacked && page > 1 ? '&stack=1' : ''}`;
  const nextPageUrl = `/api/discovery?${buildDiscoveryQuery({
    ...discoveryState,
    page: page + 1,
  })}&locale=${locale}${stacked ? '&stack=1' : ''}`;
  const [loadedUrl, setLoadedUrl] = useState(requestUrl);
  requestUrlRef.current = requestUrl;

  const refreshDiscovery = useCallback(
    async (trigger?: 'query' | 'refresh') => {
      if (!remote || urlQuery === null || mobile === null) return;
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      const generation = discoveryCache.begin(requestUrl);
      const cachedVisit =
        !hasLoaded.current && appliedUrl.current === requestUrl;
      if (
        trigger &&
        (hasLoaded.current ? !skeleton : cachedVisit) &&
        !settleRequest.current &&
        !barSettle.current
      )
        navigate(
          () =>
            new Promise<void>((resolve) => {
              barSettle.current = resolve;
            }),
        );
      leaving.current = false;
      setIsRefreshing(true);
      setRefreshFailed(false);
      try {
        let data: DiscoveryData;
        if (fetchOnMount && !hasLoaded.current) {
          const bootstrap = await traceDiscoveryRequest<{
            viewer: DiscoveryViewer;
            data: DiscoveryData;
          }>(
            'bootstrap',
            requestUrl.replace('/api/discovery?', '/api/discovery/bootstrap?'),
            controller.signal,
          );
          discoveryCache.setViewer(bootstrap.viewer);
          discoveryCache.set(requestUrl, bootstrap.data, generation);
          if (controller.signal.aborted) return;
          onViewer?.(bootstrap.viewer);
          data = bootstrap.data;
        } else {
          const prefetched = await discoveryCache
            .pending(requestUrl)
            ?.catch(() => null);
          data =
            prefetched ??
            (await traceDiscoveryRequest<DiscoveryData>(
              'discovery',
              requestUrl,
              controller.signal,
              trigger,
            ));
          discoveryCache.set(requestUrl, data, generation);
          if (controller.signal.aborted) return;
        }
        hasLoaded.current = true;
        appliedUrl.current = requestUrl;
        setRemoteData(data);
        setProfileItems(withoutBlocked(data.profiles));
        setPage(data.page);
        setLoadedUrl(requestUrl);
      } catch {
        if (!controller.signal.aborted && !leaving.current)
          setRefreshFailed(true);
      } finally {
        if (!controller.signal.aborted) setIsRefreshing(false);
        if (requestRef.current === controller) {
          requestRef.current = null;
          barSettle.current?.();
          barSettle.current = null;
        }
      }
    },
    [
      remote,
      urlQuery,
      mobile,
      requestUrl,
      fetchOnMount,
      onViewer,
      navigate,
      skeleton,
    ],
  );

  const countResults = useCallback(
    async (draft: FilterDraft, signal: AbortSignal) => {
      if (!remote) {
        return applyTagFilter(
          applyDiscoverySearch(
            applyDiscoveryFilters(
              profileItems,
              draft.filterValues,
              viewerContext,
            ),
            searchQuery,
            locale,
          ),
          draft.selectedTags,
          matchAllTags,
        ).length;
      }
      const response = await fetch(
        `/api/discovery?${buildDiscoveryQuery({ ...draft, matchAllTags, searchQuery: debouncedSearch, page: 1 })}&locale=${locale}&count=1`,
        { cache: 'no-store', signal },
      );
      if (!response.ok) throw new Error('Discovery count failed');
      const data: Pick<DiscoveryData, 'total'> = await response.json();
      return data.total;
    },
    [
      remote,
      profileItems,
      viewerContext,
      searchQuery,
      debouncedSearch,
      matchAllTags,
      locale,
    ],
  );

  const countTagResults = useCallback(
    (selectedTags: string[], signal: AbortSignal) =>
      countResults({ filterValues, selectedTags, sortValue }, signal),
    [countResults, filterValues, sortValue],
  );

  useEffect(() => {
    if (
      remote &&
      (urlQuery === null || mobile === null || searchQuery !== debouncedSearch)
    )
      return;
    const refresh = refreshDiscovery;
    const profilesChanged = () => refresh('refresh');
    const skip = skipInitialRefresh.current && !discoveryCache.changed();
    skipInitialRefresh.current = false;
    if (!skip && !discoveryCache.prefetched(requestUrlRef.current))
      refresh('query');
    const focus = () => {
      if (!requestRef.current) void refresh();
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    const leave = () => {
      leaving.current = true;
    };
    window.addEventListener('beforeunload', leave);
    window.addEventListener('focus', focus);
    window.addEventListener('pageshow', restored);
    window.addEventListener('polycord:profiles-changed', profilesChanged);
    return () => {
      if (!unmounting.current) requestRef.current?.abort();
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('focus', focus);
      window.removeEventListener('pageshow', restored);
      window.removeEventListener('polycord:profiles-changed', profilesChanged);
    };
  }, [
    refreshDiscovery,
    remote,
    urlQuery,
    mobile,
    searchQuery,
    debouncedSearch,
  ]);

  useLayoutEffect(() => {
    if (!remote || urlQuery === null || appliedUrl.current === requestUrl)
      return;
    if (serverRendered.current && discoveryData) {
      serverRendered.current = false;
      appliedUrl.current = requestUrl;
      discoveryCache.set(
        requestUrl,
        discoveryData,
        discoveryCache.begin(requestUrl),
      );
      return;
    }
    const cached = discoveryCache.get(requestUrl);
    if (!cached) return;
    appliedUrl.current = requestUrl;
    setRemoteData(cached);
    setProfileItems(withoutBlocked(cached.profiles));
    setPage(cached.page);
    setLoadedUrl(requestUrl);
  }, [remote, urlQuery, requestUrl, discoveryData]);

  const criteriaKey = buildDiscoveryQuery({ ...discoveryState, page: 1 });

  useEffect(() => {
    if (urlQuery !== null) discoveryCache.setCriteria(criteriaKey);
  }, [criteriaKey, urlQuery]);

  const lastPage = stacked ? Math.min(totalPages, MAX_STACK_PAGES) : totalPages;
  const canPrefetch =
    remote &&
    mobile !== null &&
    Boolean(remoteData) &&
    loadedUrl === requestUrl &&
    !isRefreshing &&
    !refreshFailed &&
    safePage < lastPage;

  useEffect(() => {
    if (!canPrefetch) return;
    const prefetchNearBottom = () => {
      if (
        window.scrollY + 2 * window.innerHeight >=
        document.documentElement.scrollHeight
      )
        discoveryCache.prefetch(nextPageUrl);
    };
    window.addEventListener('scroll', prefetchNearBottom, { passive: true });
    return () => {
      window.removeEventListener('scroll', prefetchNearBottom);
    };
  }, [canPrefetch, nextPageUrl]);

  const restoreScroll = useCallback(() => {
    if (
      mobile === null ||
      stackPending ||
      isLoading ||
      (remote && (!remoteData || loadedUrl !== requestUrl))
    )
      return;
    try {
      const stored = sessionStorage.getItem(DISCOVERY_RETURN_KEY);
      if (!stored) return;
      const position = JSON.parse(stored);
      if (
        position.href ===
        `${window.location.pathname}${window.location.search}${window.location.hash}`
      ) {
        window.scrollTo(0, position.scrollY);
        sessionStorage.removeItem(DISCOVERY_RETURN_KEY);
      }
    } catch {}
  }, [
    mobile,
    stackPending,
    isLoading,
    remote,
    remoteData,
    loadedUrl,
    requestUrl,
  ]);

  useEffect(() => {
    const remember = () => {
      try {
        sessionStorage.setItem(
          DISCOVERY_RETURN_KEY,
          JSON.stringify({
            href: `${window.location.pathname}${window.location.search}${window.location.hash}`,
            scrollY: window.scrollY,
          }),
        );
      } catch {}
    };
    window.addEventListener('polycord:navigate', remember);
    return () => window.removeEventListener('polycord:navigate', remember);
  }, []);

  useEffect(() => {
    if (urlQuery === null) return;
    const query = buildDiscoveryQuery(
      {
        filterValues,
        searchQuery,
        selectedTags,
        matchAllTags,
        sortValue,
        page,
      },
      new URLSearchParams(window.location.search),
    );

    if (query === new URLSearchParams(window.location.search).toString()) {
      return;
    }

    lastWrittenQuery.current = query;
    window.history.replaceState(
      null,
      '',
      `${query ? `${pathname}?${query}` : pathname}${window.location.hash}`,
    );
  }, [
    filterValues,
    searchQuery,
    selectedTags,
    matchAllTags,
    sortValue,
    page,
    pathname,
    urlQuery,
  ]);

  const showSkeleton = (isLoading || (remote && !remoteData)) && !refreshFailed;
  const showRefillSkeleton = refilling && profileItems.length === 0;
  useEffect(() => {
    if (urlQuery !== null && mobile !== null) markControlsReady();
  }, [urlQuery, mobile]);
  const handleGridReady = useCallback(() => {
    restoreScroll();
    if (
      !isLoading &&
      !isRefreshing &&
      loadedUrl === requestUrl &&
      hasLoaded.current
    ) {
      finishLoadTrace();
      const target = profileSheetStore.get();
      if (target && typeof target !== 'string' && target.waitForDiscovery)
        profileSheetStore.open({
          ...target,
          isSaved: (
            remoteData?.savedProfileIds ??
            savedProfileIds ??
            []
          ).includes(target.profile.id),
          viewerTimezone,
          viewerAvailability: viewerAvailability ?? undefined,
          staff,
          waitForDiscovery: false,
        });
    }
  }, [
    restoreScroll,
    isLoading,
    isRefreshing,
    loadedUrl,
    requestUrl,
    remoteData,
    savedProfileIds,
    viewerAvailability,
    viewerTimezone,
    staff,
  ]);

  useEffect(() => {
    if (!refreshFailed || isRefreshing) return;
    const target = profileSheetStore.get();
    if (target && typeof target !== 'string' && target.waitForDiscovery)
      profileSheetStore.open({ ...target, waitForDiscovery: false });
  }, [refreshFailed, isRefreshing]);

  const trackRequest = () => {
    requestRef.current?.abort();
    settleRequest.current?.();
    setRefreshFailed(false);
    setAwaitingResults(true);
    navigate(
      () =>
        new Promise<void>((resolve) => {
          settleRequest.current = resolve;
        }),
    );
  };

  const handleSearchChange = (value: string) => {
    requestRef.current?.abort();
    setSearchQuery(value);
    setPage(1);
  };

  const handleSortChange = (value: DiscoverySortValue) => {
    setSortValue(value);
    setPage(1);
    trackRequest();
  };

  const handleFilterChange = (filterId: string, value: string | string[]) => {
    setFilterValues((previous) => ({ ...previous, [filterId]: value }));
    setPage(1);
    trackRequest();
  };

  const handleClearFilters = () => {
    setFilterValues({});
    setPage(1);
    trackRequest();
  };

  const handleRemoveFilter = (filterId: string, value: string) => {
    setFilterValues((previous) => {
      const current = previous[filterId];
      return {
        ...previous,
        [filterId]: Array.isArray(current)
          ? current.filter((entry) => entry !== value)
          : '',
      };
    });
    setPage(1);
    trackRequest();
  };

  const handleApplyFilters = (draft: FilterDraft) => {
    setFilterValues(draft.filterValues);
    setSelectedTags(draft.selectedTags);
    setSortValue(draft.sortValue);
    setPage(1);
    trackRequest();
  };

  const appliedFilters: AppliedFilter[] = filterDefs.flatMap((filter) =>
    [filterValues[filter.id] ?? []]
      .flat()
      .filter(Boolean)
      .map((value) => ({
        key: `${filter.id}:${value}`,
        label:
          filter.options.find((option) => option.value === value)?.label ??
          value,
        onRemove: () => handleRemoveFilter(filter.id, value),
      })),
  );

  const handleToggleTag = (tag: string) => {
    if (!selectedTags.includes(tag) && selectedTags.length >= MAX_SELECTED_TAGS)
      return;
    setSelectedTags((previous) =>
      previous.includes(tag)
        ? previous.filter((value) => value !== tag)
        : [...previous, tag],
    );
    setPage(1);
    trackRequest();
  };

  const handleApplyTags = (tags: string[]) => {
    setSelectedTags(tags);
    setPage(1);
    trackRequest();
  };

  const handleMatchChange = (matchAll: boolean) => {
    setMatchAllTags(matchAll);
    setPage(1);
    trackRequest();
  };

  const handleClearTags = () => {
    setSelectedTags([]);
    setPage(1);
    trackRequest();
  };

  const handleAddTagFilter = (tag: string) => {
    if (!selectedTags.includes(tag) && selectedTags.length >= MAX_SELECTED_TAGS)
      return;
    setSelectedTags((previous) =>
      previous.includes(tag) ? previous : [...previous, tag],
    );
    setPage(1);
    trackRequest();
  };

  const handleAddMultiFilter = (filterId: string, value: string) => {
    setFilterValues((previous) => {
      const current = previous[filterId];
      const values = Array.isArray(current)
        ? current
        : current
          ? [current]
          : [];

      if (values.includes(value)) {
        return previous;
      }

      return { ...previous, [filterId]: [...values, value] };
    });
    setPage(1);
    trackRequest();
  };

  const handleViewProfile = (profileId: string) => {
    const href = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    router.push(`/${locale}/u/${profileId}?from=${encodeURIComponent(href)}`);
  };

  const handleShareProfile = async (profileId: string) => {
    const profile = profileItems.find((item) => item.id === profileId);
    if (
      await copyText(
        buildPublicProfileUrl(locale, profile ?? { id: profileId }),
      )
    ) {
      if (profileId !== currentProfileId) recordProfileShare(profileId);
      addToast({
        title: t('shareCopiedTitle'),
        variant: 'info',
        description: t('shareCopiedDescription'),
        iconUrl: profile?.avatarUrl,
        duration: BUMP_TOAST_DURATION,
      });
    } else {
      addToast({
        title: t('shareErrorTitle'),
        variant: 'error',
        description: t('shareErrorDescription'),
        duration: BUMP_TOAST_DURATION,
      });
    }
  };

  const handleReportProfile = (profileId: string) => {
    if (!isLoggedIn) {
      addToast({
        title: t('reportLoginTitle'),
        variant: 'info',
        description: t('reportLoginDescription'),
        duration: BUMP_TOAST_DURATION,
      });
      return;
    }

    const target = profileItems.find((profile) => profile.id === profileId);
    setReportTarget({ id: profileId, name: target?.displayName });
  };

  const handleModerateProfile = (
    profileId: string,
    trigger: HTMLElement | null,
  ) => {
    const target = profileItems.find((profile) => profile.id === profileId);
    setModerationTarget({
      id: profileId,
      name: target?.displayName ?? '',
      trigger,
      preview: {
        username: target?.discordUsername,
        avatarUrl: target?.avatarUrl,
        state: moderationOverrides[profileId] ?? target?.moderation,
      },
    });
  };

  const handleModerateIntent = useCallback((profileId: string) => {
    preloadModeration();
    prefetchCase(profileId);
  }, []);

  const handleModerationChange = useCallback(
    (state: ModState) => {
      const id = moderationTarget?.id;
      if (id)
        setModerationOverrides((current) => ({ ...current, [id]: state }));
    },
    [moderationTarget?.id],
  );

  const handleSubmitReport = async (
    reason: ReportReason,
    details: string,
    alsoBlock: boolean,
  ): Promise<void> => {
    if (!reportTarget) {
      return;
    }

    try {
      await reportProfileRequest(reportTarget.id, reason, details || undefined);
      addToast({
        title: t('reportSuccessTitle'),
        variant: 'info',
        description: t('reportSuccessDescription'),
        duration: BUMP_TOAST_DURATION,
      });
      if (alsoBlock) void handleBlockProfile(reportTarget.id);
    } catch (error) {
      const limited =
        error instanceof ReportProfileError && error.status === 429;
      addToast({
        title: limited ? t('reportCooldownTitle') : t('reportErrorTitle'),
        variant: 'error',
        description: limited
          ? t('reportCooldownDescription')
          : t('reportErrorDescription'),
        mobileDescription: limited ? t('reportCooldownDescription') : undefined,
        duration: BUMP_TOAST_DURATION,
      });
      throw error;
    }
  };

  const canRefill = remote && Boolean(remoteData) && safePage < totalPages;

  const refillAfterBlock = async () => {
    if (!canRefill) return;
    refillRef.current?.abort();
    const controller = new AbortController();
    refillRef.current = controller;
    const url = requestUrl;
    const generation = discoveryCache.begin(url);
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) return;
      const data: DiscoveryData = await response.json();
      if (
        controller.signal.aborted ||
        requestUrlRef.current !== url ||
        data.page !== page
      )
        return;
      discoveryCache.set(url, data, generation);
      setRemoteData(data);
      setProfileItems((previous) => {
        const shown = new Set(previous.map(({ id }) => id));
        return [
          ...previous,
          ...withoutBlocked(data.profiles).filter(({ id }) => !shown.has(id)),
        ];
      });
    } catch {
    } finally {
      if (refillRef.current === controller) {
        refillRef.current = null;
        setRefilling(false);
      }
    }
  };

  const handleUndoBlock = async (
    profileId: string,
    profile: DiscoveryProfile,
    index: number,
  ) => {
    try {
      await blockProfileRequest(profileId, false);
      setProfileItems((previous) => {
        if (previous.some((item) => item.id === profileId)) {
          return previous;
        }

        const next = [...previous];
        next.splice(Math.min(index, next.length), 0, profile);
        return stacked ? next : next.slice(0, groupSizes[safePage - 1]);
      });
    } catch {
      addToast({
        title: t('unblockErrorTitle'),
        variant: 'error',
        description: t('unblockErrorDescription'),
        duration: BUMP_TOAST_DURATION,
      });
    }
  };

  const handleBlockProfile = async (profileId: string) => {
    if (!isLoggedIn) {
      addToast({
        title: t('blockLoginTitle'),
        variant: 'info',
        description: t('blockLoginDescription'),
        duration: BUMP_TOAST_DURATION,
      });
      return;
    }

    const index = profileItems.findIndex((profile) => profile.id === profileId);

    if (index === -1) {
      return;
    }

    const blocked = profileItems[index];
    if (canRefill) setRefilling(true);
    if (!mobile) {
      setProfileItems((previous) =>
        previous.filter((profile) => profile.id !== profileId),
      );
    }

    try {
      await blockProfileRequest(profileId, true);
      if (mobile) {
        setProfileItems((previous) =>
          previous.filter((profile) => profile.id !== profileId),
        );
      }
      void refillAfterBlock();
      addToast({
        title: t('blockSuccessTitle'),
        variant: 'info',
        description: t('blockSuccessDescription'),
        action: {
          label: t('blockUndo'),
          onClick: () => handleUndoBlock(profileId, blocked, index),
        },
        duration: BUMP_TOAST_DURATION,
      });
    } catch {
      setRefilling(false);
      setProfileItems((previous) => {
        if (previous.some((item) => item.id === profileId)) {
          return previous;
        }

        const next = [...previous];
        next.splice(Math.min(index, next.length), 0, blocked);
        return next;
      });
      addToast({
        title: t('blockErrorTitle'),
        variant: 'error',
        description: t('blockErrorDescription'),
        duration: BUMP_TOAST_DURATION,
      });
    }
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    trackRequest();
  };

  useLayoutEffect(() => {
    if (!awaitingResults) return;
    if (remote && loadedUrl !== requestUrl && (isRefreshing || !refreshFailed))
      return;
    window.scrollTo(0, 0);
    setAwaitingResults(false);
  }, [
    awaitingResults,
    isRefreshing,
    remote,
    loadedUrl,
    requestUrl,
    refreshFailed,
  ]);

  useEffect(() => {
    if (awaitingResults || isRefreshing) return;
    settleRequest.current?.();
    settleRequest.current = null;
  }, [awaitingResults, isRefreshing]);

  const initialSettle = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (skeleton || !showSkeleton || initialSettle.current) return;
    navigate(
      () =>
        new Promise<void>((resolve) => {
          initialSettle.current = resolve;
        }),
    );
  }, [showSkeleton, navigate, skeleton]);
  useEffect(() => {
    if (showSkeleton) return;
    initialSettle.current?.();
    initialSettle.current = null;
  }, [showSkeleton]);

  useEffect(
    () => () => {
      settleRequest.current?.();
      initialSettle.current?.();
      barSettle.current?.();
    },
    [],
  );

  const navigationBump = useNavigationBump();
  const showBumpHint = navigationBump?.showHint;
  const lastBump = navigationBump?.lastBump;
  const handledBump = useRef(lastBump);
  useEffect(() => {
    if (!lastBump || handledBump.current === lastBump) return;
    handledBump.current = lastBump;
    void refreshDiscovery('refresh');
    if (!remote) {
      setProfileItems((previous) =>
        previous.map((profile) =>
          profile.id === currentProfileId
            ? {
                ...profile,
                bumpedMinutesAgo: 0,
                lastBumpRelative: undefined,
                lastBumpedAt: lastBump.lastBumpedAt,
              }
            : profile,
        ),
      );
    }
  }, [currentProfileId, lastBump, refreshDiscovery, remote]);

  const hintShown = useRef(false);

  useEffect(() => {
    if (hintShown.current) return;
    const key = `polycord:bump-hint:${userId}`;
    const clear = () => {
      try {
        sessionStorage.removeItem(key);
      } catch {}
    };
    let hint: string | null;
    try {
      hint = sessionStorage.getItem(key);
      if (hint === 'private' && currentProfileId) {
        hint = '1';
        sessionStorage.setItem(key, hint);
      }
    } catch {
      return;
    }
    if (hint === 'private') {
      if (needsOnboarding) return;
      hintShown.current = true;
      addToast({
        title: t('bumpPrivateHintTitle'),
        variant: 'info',
        description: t('bumpPrivateHintDescription'),
        mobileDescription: t('bumpPrivateHintDescription'),
        persistent: true,
        onClose: clear,
        action: {
          label: t('bumpMakePublicAction'),
          onClick: () => router.push(`/${locale}/profile`),
        },
        activity: {
          actionLabel: t('bumpMakePublicAction'),
          onOpen: () => router.push(`/${locale}/profile`),
        },
      });
      return;
    }
    if (hint !== '1' || !currentProfileId || !showBumpHint) return;
    if (bumpReadyAt) {
      clear();
      return;
    }
    hintShown.current = true;
    showBumpHint(clear);
  }, [
    currentProfileId,
    needsOnboarding,
    bumpReadyAt,
    userId,
    addToast,
    showBumpHint,
    t,
    router,
    locale,
  ]);

  if (!skeleton && showSkeleton)
    return (
      <>
        <UrlObserver onChange={receiveQuery} />
        <output className="sr-only">{t('resultsSearching')}</output>
      </>
    );

  return (
    <>
      <UrlObserver onChange={receiveQuery} />
      {needsOnboarding && !isPromptDismissed ? (
        <aside className="DiscoveryOnboardingPrompt fixed right-4 bottom-[calc(var(--dock-space,0px)+16px)] z-40 w-[min(420px,calc(100vw-2rem))] rounded-lg bg-background-darker p-4 pr-11 shadow-xl">
          <div className="flex items-start">
            <button
              type="button"
              onClick={() => router.push(`/${locale}/onboarding`)}
              className="min-w-0 flex-1 text-left focus-visible:bg-background-main focus-visible:text-foreground"
            >
              <p className="font-figtree font-semibold text-foreground">
                {t('onboardingPromptTitle')}
              </p>
              <p className="mt-1 text-muted text-sm">
                {t('onboardingPromptProgress', { completion })}
                {missingRequiredFields.length > 0
                  ? ` ${t('onboardingPromptStillNeeded', {
                      fields: missingRequiredFields
                        .map((field) => t(onboardingFieldLabelKeys[field]))
                        .join(', '),
                    })}`
                  : ` ${t('onboardingPromptReady')}`}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background-main">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${completion}%` }}
                />
              </div>
            </button>
            <button
              type="button"
              onClick={dismissPrompt}
              className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-background-main hover:text-foreground focus-visible:bg-background-main focus-visible:text-foreground"
              aria-label={t('onboardingPromptDismiss')}
            >
              <MdClose size={16} />
            </button>
          </div>
        </aside>
      ) : null}

      <main className={`${siteContainerClass} py-8`}>
        <h1 className="sr-only">{t('pageTitle')}</h1>
        {authError || queryAuthError ? (
          <div
            className="mb-6 rounded-md border border-red-400/40 bg-danger-surface px-4 py-3 font-figtree text-danger text-sm"
            role="alert"
          >
            <p className="font-semibold">
              {t(
                (authError ?? queryAuthError) === 'suspended'
                  ? 'authErrorSuspendedTitle'
                  : 'authErrorTitle',
              )}
            </p>
            <p className="mt-1 text-danger">
              {t(
                (authError ?? queryAuthError) === 'suspended'
                  ? 'authErrorSuspendedDescription'
                  : 'authErrorDescription',
              )}
            </p>
          </div>
        ) : null}

        <div className="max-md:-mx-4 max-md:-mt-2 mb-[14px] max-md:sticky max-md:top-0 max-md:z-10 max-md:bg-background-main max-md:px-4 max-md:py-2">
          <SearchBar value={searchQuery} onChange={handleSearchChange} />
        </div>
        <div className="mb-[26px] flex flex-col gap-[14px]">
          <div className={fetchOnMount ? 'min-h-[96px]' : undefined}>
            {remote && !remoteData ? (
              <div
                aria-hidden="true"
                className="h-24 animate-pulse rounded-lg bg-background-darker"
              />
            ) : tagCounts.length > 0 ? (
              <TagCloud
                tags={tagCounts}
                selected={selectedTags}
                onToggle={handleToggleTag}
                onClear={handleClearTags}
                onApply={handleApplyTags}
                matchAll={matchAllTags}
                onMatchChange={handleMatchChange}
                countResults={countTagResults}
                collapsible={mobile === true}
                applied={mobile === true ? appliedFilters : undefined}
              />
            ) : null}
          </div>
          <FilterBar
            className="max-md:hidden"
            filters={filterDefs}
            values={filterValues}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
            sortControl={
              <>
                <LayoutMenu value={layout} onChange={setLayout} />
                <SortMenu
                  value={sortValue}
                  onChange={handleSortChange}
                  options={sortOptions}
                />
              </>
            }
          />
        </div>

        {sponsors?.banner ? (
          <div className="mb-[22px]">
            <SponsorBanner sponsor={sponsors.banner} />
          </div>
        ) : null}

        {refreshFailed ? (
          <div
            className="rounded-md border border-red-400/40 bg-danger-surface px-4 py-3 font-figtree text-danger text-sm"
            role="alert"
          >
            <p className="font-semibold">{t('feedErrorTitle')}</p>
            <p className="mt-1 text-danger">{t('feedErrorDescription')}</p>
            <button
              type="button"
              className="mt-2 underline hover:text-foreground focus-visible:text-foreground"
              onClick={() => refreshDiscovery('query')}
            >
              {t('retryFeed')}
            </button>
          </div>
        ) : null}
        {(!refreshFailed || profileItems.length > 0) && (
          <>
            <h2 className="sr-only">{t('resultsHeading')}</h2>
            <div className="mb-[18px] flex flex-wrap items-center gap-2">
              <span
                aria-live="polite"
                className="font-semibold text-[15px] text-primary"
              >
                {skeleton &&
                (showSkeleton || (isRefreshing && !awaitingResults))
                  ? t('resultsSearching')
                  : t('resultsCount', { count: totalResults })}
              </span>
              <div className="ml-auto flex min-w-0 items-center gap-1 md:hidden">
                <SortSheet
                  value={sortValue}
                  options={sortOptions}
                  onChange={handleSortChange}
                />
                <FilterSheet
                  filters={filterDefs}
                  tags={tagCounts}
                  sortOptions={sortOptions}
                  value={{ filterValues, selectedTags, sortValue }}
                  onApply={handleApplyFilters}
                  countResults={countResults}
                />
              </div>
            </div>

            {showSkeleton || showRefillSkeleton ? (
              <ProfileGridSkeleton />
            ) : (
              <ProfileGrid
                layout={layout}
                profiles={displayedItems}
                onReady={handleGridReady}
                isLoggedIn={isLoggedIn}
                savedProfileIds={remoteData?.savedProfileIds ?? savedProfileIds}
                currentProfileId={currentProfileId}
                viewerTimezone={viewerTimezone}
                viewerAvailability={viewerAvailability ?? undefined}
                onSaveProfile={saveProfileRequest}
                onCopyUsername={(_username, profileId) => {
                  notifyUsernameCopied(profileId).catch(() => {});
                }}
                onViewProfile={handleViewProfile}
                onShare={handleShareProfile}
                onModerate={staff ? handleModerateProfile : undefined}
                onModerateIntent={staff ? handleModerateIntent : undefined}
                onReport={handleReportProfile}
                onBlock={handleBlockProfile}
                onTagClick={(tag) => handleAddTagFilter(tag)}
                onLanguageClick={(language, _level, isPrimary) =>
                  handleAddMultiFilter(
                    isPrimary ? 'primaryLanguage' : 'targetLanguage',
                    language,
                  )
                }
                onCountryClick={(country) =>
                  handleAddMultiFilter('country', country)
                }
                addToast={addToast}
                sponsored={sponsored}
                emptyState={
                  hasActiveFilters ? undefined : t('emptyFeedDescription')
                }
              />
            )}

            {showSkeleton || showRefillSkeleton ? null : stacked ? (
              safePage < Math.min(totalPages, MAX_STACK_PAGES) ? (
                <button
                  type="button"
                  onClick={() => setPage(safePage + 1)}
                  disabled={isRefreshing}
                  className="mt-1 mb-6 h-12 w-full rounded-lg border border-line font-semibold text-sm text-soft transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:bg-overlay active:scale-[0.98] disabled:opacity-60"
                >
                  {t('loadMore')}
                </button>
              ) : safePage >= totalPages && totalResults > 0 ? (
                <p className="pt-1 pb-7 text-center text-subtle text-xs">
                  {t('endOfResults')}
                </p>
              ) : null
            ) : (
              <Pagination
                page={safePage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
          </>
        )}
      </main>

      {staff && moderationTarget && mobile ? (
        <MobileTakeAction
          profileId={moderationTarget.id}
          displayName={moderationTarget.name}
          meId={staff.meId}
          meRole={staff.role}
          addToast={addToast}
          preview={moderationTarget.preview}
          onClose={() => setModerationTarget(null)}
          onStateChange={handleModerationChange}
        />
      ) : null}
      {staff && moderationTarget && !mobile ? (
        <TakeActionPanel
          profileId={moderationTarget.id}
          displayName={moderationTarget.name}
          meId={staff.meId}
          meRole={staff.role}
          returnFocus={moderationTarget.trigger}
          preview={moderationTarget.preview}
          onClose={() => setModerationTarget(null)}
          onStateChange={handleModerationChange}
        />
      ) : null}

      {reportTarget ? (
        <ReportDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setReportTarget(null);
            }
          }}
          profileName={reportTarget.name}
          onSubmit={handleSubmitReport}
        />
      ) : null}

      <BackToTop count={appliedFilters.length + selectedTags.length} />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};
