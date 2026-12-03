import {
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { MdChevronLeft, MdChevronRight } from 'react-icons/md';
import type { PreviewEvent } from './frame-messages';
import { height, loadScene, type PreviewConnection, widths } from './frames';
import {
  type Catalogue,
  findingSection,
  indexPlacements,
  outstanding,
  type Placement,
  reviewSections,
  type Scene,
  sectionProgress,
} from './placements';
import type { ReviewStatus } from './preview';
import {
  available,
  type Choice,
  choiceOptions,
  type Finding,
  type Locale,
  lineError,
  lineSource,
  locales,
  type Observation,
  pickLine,
  previewWording,
  type Review,
  readCheckpoint,
  type Snapshot,
  snapshots,
  updateWording,
  verifiableWording,
  verified,
  verifyBothLines,
  verifyLine,
  type Wording,
  wording,
} from './review-state';
import { connectReview } from './sync-review';

const languages = { en: 'English', ja: '日本語' };
type SetReview = Dispatch<SetStateAction<Review | null>>;

function localRoute(locale: Locale, route: string) {
  if (route.startsWith('!/')) return `http://localhost:3000${route.slice(1)}`;
  if (!route || route.startsWith('/'))
    return `http://localhost:3000/${locale}${route}`;
}

function exportReview(review: Review, catalogue: Catalogue) {
  const placements = indexPlacements(catalogue);
  const report = Object.fromEntries(
    snapshots.map((base) => {
      const state = review.per[base];
      const snapshot = { ...review, base };
      return [
        base,
        {
          snapshot: review.inventory.bases[base],
          section: state.section,
          rules: state.terms,
          previewErrors: catalogue.errors,
          findings: review.inventory.issues
            .filter((finding) => available(finding, base))
            .map((finding) => {
              const occurrences = placements.get(finding.key) ?? [];
              return {
                key: finding.key,
                section: findingSection(finding),
                locations: finding.location,
                choice: state.picks[finding.key] ?? null,
                original: finding.original[base],
                selected: wording(snapshot, finding),
                placements: occurrences,
                verification: finding.noteOnly
                  ? undefined
                  : Object.fromEntries(
                      locales.map((locale) => [
                        locale,
                        verified(snapshot, finding, locale)
                          ? 'Verified'
                          : 'Needs review',
                      ]),
                    ),
                outstanding: outstanding(snapshot, finding, occurrences),
              };
            }),
        },
      ];
    }),
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, snapshots: report }, null, 2)], {
      type: 'application/json',
    }),
  );
  link.download = 'polycord-visual-locale-review.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function CheckpointImport({
  onImport,
  existing,
}: {
  onImport: (review: Review) => void;
  existing: boolean;
}) {
  const [error, setError] = useState('');

  async function importFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const files = new FormData(event.currentTarget);
    const html = files.get('review') as File;
    const progress = files.get('progress') as File;
    try {
      onImport(readCheckpoint(await html.text(), await progress.text()));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'The checkpoint could not be opened.',
      );
    }
  }

  return (
    <form className="lr-import" onSubmit={importFiles}>
      <h2>{existing ? 'Replace checkpoint' : 'Open your saved review'}</h2>
      <p>
        {existing
          ? 'Importing replaces the shared choices and clears verification on all devices.'
          : 'A shared review opens here automatically. You can also import a saved checkpoint.'}
      </p>
      <label>
        Live review HTML
        <input name="review" type="file" accept=".html" required />
      </label>
      <label>
        Progress JSON
        <input name="progress" type="file" accept=".json" required />
      </label>
      <button type="submit" className="lr-primary">
        Import checkpoint
      </button>
      {error && (
        <p role="alert" className="lr-warning">
          {error}
        </p>
      )}
    </form>
  );
}

function WordingEditor({
  finding,
  review,
  onChoose,
  readOnly,
}: {
  finding: Finding;
  review: Review;
  onChoose: (choice: Choice) => void;
  readOnly: boolean;
}) {
  const options = choiceOptions(review.inventory, finding, review.base);
  const choice = review.per[review.base].picks[finding.key];
  const selected = wording(review, finding);
  const original = finding.original[review.base];
  const [drafts, setDrafts] = useState<Wording>({});

  function stepOption(locale: Locale, direction: -1 | 1) {
    const index = options.findIndex(
      ({ id }) => id === lineSource(choice, locale),
    );
    const current = index < 0 && direction === -1 ? 0 : index;
    const { id } =
      options[(current + direction + options.length) % options.length];
    onChoose(
      pickLine(
        choice,
        locale,
        id,
        id === 'custom'
          ? (choice?.text?.[locale] ?? selected[locale])
          : undefined,
      ),
    );
  }

  function commit(locale: Locale) {
    const draft = drafts[locale];
    if (draft === undefined) return;
    setDrafts(({ [locale]: _, ...rest }) => rest);
    if (draft !== selected[locale])
      onChoose(pickLine(choice, locale, 'custom', draft));
  }

  return (
    <>
      {!finding.noteOnly && (
        <div className="lr-wording">
          {locales.map((locale) => {
            const text = drafts[locale] ?? selected[locale];
            const editable = !readOnly && original[locale] !== undefined;
            const source =
              drafts[locale] === undefined
                ? lineSource(choice, locale)
                : 'custom';
            const error =
              original[locale] !== undefined &&
              lineError(finding, review.base, locale, text ?? original[locale]);
            return (
              <section key={locale}>
                <div className="lr-line-head">
                  <span className="lr-label">{languages[locale]}</span>
                  <fieldset
                    className="lr-option-picker"
                    aria-label={`${languages[locale]} wording option`}
                    onKeyDown={(event) => {
                      if (
                        !editable ||
                        event.altKey ||
                        event.ctrlKey ||
                        event.metaKey ||
                        (event.key !== 'ArrowLeft' &&
                          event.key !== 'ArrowRight')
                      )
                        return;
                      event.preventDefault();
                      stepOption(locale, event.key === 'ArrowLeft' ? -1 : 1);
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`Previous ${languages[locale]} wording option`}
                      disabled={!editable}
                      onClick={() => stepOption(locale, -1)}
                    >
                      <MdChevronLeft aria-hidden="true" />
                    </button>
                    <span aria-live="polite">
                      {options.find(({ id }) => id === source)?.label ??
                        source ??
                        'Choose wording'}
                    </span>
                    <button
                      type="button"
                      aria-label={`Next ${languages[locale]} wording option`}
                      disabled={!editable}
                      onClick={() => stepOption(locale, 1)}
                    >
                      <MdChevronRight aria-hidden="true" />
                    </button>
                  </fieldset>
                </div>
                {editable ? (
                  <textarea
                    lang={locale}
                    aria-label={`${languages[locale]} wording`}
                    value={text ?? ''}
                    onChange={(event) =>
                      setDrafts({ ...drafts, [locale]: event.target.value })
                    }
                    onBlur={() => commit(locale)}
                  />
                ) : (
                  <p lang={locale}>
                    {selected[locale] ?? 'Unavailable in this snapshot'}
                  </p>
                )}
                {error && <p className="lr-warning">{error}</p>}
              </section>
            );
          })}
        </div>
      )}
      {finding.refs.length > 0 && (
        <details className="lr-detail">
          <summary>Audit notes</summary>
          {finding.refs.map((index) => {
            const note = review.inventory.notes[index];
            return (
              note && (
                <p key={index}>
                  <strong>{note.src}</strong> {note.body}
                </p>
              )
            );
          })}
        </details>
      )}
    </>
  );
}

function LineStatus({
  review,
  finding,
  locale,
}: {
  review: Review;
  finding: Finding;
  locale: Locale;
}) {
  const done = verified(review, finding, locale);
  return (
    <span className={done ? 'lr-verified' : 'lr-warning'}>
      {languages[locale]} <strong>{done ? 'Verified' : 'Needs review'}</strong>
    </span>
  );
}

function LanguagePicker({
  locale,
  onChange,
  reviewed,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
  reviewed?: Record<Locale, boolean>;
}) {
  return (
    <fieldset className="lr-language" aria-label="Preview language">
      {locales.map((language) => (
        <button
          type="button"
          key={language}
          aria-pressed={locale === language}
          aria-label={
            reviewed &&
            `${languages[language]}, ${reviewed[language] ? 'verified' : 'needs review'}`
          }
          data-verification={
            reviewed && (reviewed[language] ? 'verified' : 'pending')
          }
          onClick={() => onChange(language)}
        >
          {languages[language]}
        </button>
      ))}
    </fieldset>
  );
}

function ReviewArrows({
  label,
  previous,
  next,
  children,
}: {
  label: string;
  previous?: () => void;
  next?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="lr-review-arrows">
      <button
        type="button"
        className="lr-step"
        aria-label={`Previous ${label}`}
        disabled={!previous}
        onClick={previous}
      >
        <MdChevronLeft aria-hidden="true" />
      </button>
      {children}
      <button
        type="button"
        className="lr-step"
        aria-label={`Next ${label}`}
        disabled={!next}
        onClick={next}
      >
        <MdChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}

function Workspace({
  review,
  setReview,
  catalogue,
}: {
  review: Review;
  setReview: SetReview;
  catalogue: Catalogue;
}) {
  const { base, inventory } = review;
  const state = review.per[base];
  const sections = reviewSections;
  const [locale, setLocale] = useState<Locale>('en');
  const [sceneOverride, setScene] = useState<Scene>();
  const [findingKey, setFinding] = useState('');
  const [placementId, setPlacement] = useState('');
  const [interactive, setInteractive] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [reload, setReload] = useState(0);
  const [reading, setReading] = useState(true);
  const [error, setError] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [browsedSection, setBrowsedSection] = useState(0);
  const [sectionFilter, setSectionFilter] = useState<
    'incomplete' | 'completed'
  >('incomplete');
  const [sceneSize, setSceneSize] = useState({ width: 0, height: 0 });
  const [live, setLive] = useState<Observation>();
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [mobileView, setMobileView] = useState<'review' | 'preview'>('review');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewOptionsOpen, setPreviewOptionsOpen] = useState(false);
  const [phone, setPhone] = useState(
    () => window.matchMedia('(max-width: 850px)').matches,
  );
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const spare = useRef<HTMLIFrameElement>(null);
  const [front, setFront] = useState(0);
  const bridge = useRef<PreviewConnection | null>(null);
  const zoomFromPreview =
    useRef<(event: Extract<PreviewEvent, { type: 'zoom' }>) => void>(null);
  const canEdit = !browsing && !reading && !interactive && !error;
  const interaction = useRef({ inspect: !interactive, canEdit });
  interaction.current = { inspect: !interactive, canEdit };

  const findings = useMemo(
    () => inventory.issues.filter((finding) => available(finding, base)),
    [inventory, base],
  );
  const findingsByKey = useMemo(
    () => new Map(findings.map((finding) => [finding.key, finding])),
    [findings],
  );
  const positions = useMemo(() => indexPlacements(catalogue), [catalogue]);
  const progress = useMemo(
    () =>
      reviewSections.map((section) =>
        sectionProgress(review, section, findings, positions),
      ),
    [review, findings, positions],
  );
  const unlocked = progress.findIndex(({ pending }) => pending.size > 0);
  const sectionLimit = unlocked < 0 ? sections.length - 1 : unlocked;
  const reviewSectionIndex = Math.min(
    sectionLimit,
    Math.max(
      0,
      sections.findIndex(({ id }) => id === state.section),
    ),
  );
  const sectionIndex = browsing ? browsedSection : reviewSectionIndex;
  const section = sections[sectionIndex];
  const { findings: sectionFindings, pending, total } = progress[sectionIndex];
  const sectionStatus = total
    ? `${total - pending.size}/${total} verified`
    : 'No keys to verify';
  const status = total ? (pending.size ? 'pending' : 'verified') : undefined;
  const matchingSections = progress.flatMap(({ pending, total }, index) =>
    total &&
    (sectionFilter === 'incomplete' ? pending.size > 0 : pending.size === 0)
      ? [index]
      : [],
  );
  const previousSection = matchingSections.findLast(
    (index) => index < sectionIndex,
  );
  const nextSection = matchingSections.find((index) => index > sectionIndex);
  const scene =
    sceneOverride ??
    (phone
      ? section.scenes.find(({ viewport }) => viewport === 'mobile')
      : undefined) ??
    section.scenes[0];
  const sceneIndex = scene && catalogue.scenes[scene.id]?.[locale];
  const previewScenes =
    scene && !section.scenes.includes(scene)
      ? [...section.scenes, scene]
      : section.scenes;
  const reviewStatusByKey = useMemo(
    () =>
      new Map<string, ReviewStatus>(
        sectionFindings
          .filter((finding) => !finding.noteOnly)
          .map((finding) => [
            finding.key,
            verified(review, finding, locale) ? 'verified' : 'pending',
          ]),
      ),
    [sectionFindings, review, locale],
  );
  const textStatuses = useMemo(
    () =>
      new Map(
        live?.occurrences.flatMap(({ id, key, surface }) => {
          const status = reviewStatusByKey.get(key);
          return surface === 'Text' && status ? [[id, status] as const] : [];
        }),
      ),
    [live, reviewStatusByKey],
  );
  const inspectable =
    live?.occurrences.filter(
      ({ key, surface }) => surface !== 'Text' && reviewStatusByKey.has(key),
    ) ?? [];
  const pendingAttributes = new Set(
    inspectable
      .filter(({ key }) => reviewStatusByKey.get(key) === 'pending')
      .map(({ key }) => key),
  );
  const finding = findingsByKey.get(findingKey) ?? sectionFindings[0];
  const placements = finding ? (positions.get(finding.key) ?? []) : [];
  const selectedPlacement =
    placements.find(({ id }) => id === placementId) ??
    placements.find(
      ({ scene: item, rendered }) => item === scene && rendered[locale],
    );
  const occurrence = live?.occurrences.find(({ key }) => key === finding?.key);
  const preview = useMemo(
    () => JSON.stringify(previewWording(review, locale)),
    [review, locale],
  );
  const latestPreview = useRef(preview);
  latestPreview.current = preview;
  const shownPreview = useRef('');
  const canVerify = Boolean(
    finding &&
      occurrence &&
      canEdit &&
      verifiableWording(review, finding, locale) !== undefined,
  );
  const verifiedLanguages =
    finding && !finding.noteOnly
      ? {
          en: verified(review, finding, 'en'),
          ja: verified(review, finding, 'ja'),
        }
      : undefined;
  const currentVerified = verifiedLanguages?.[locale];
  const showMobileVerification =
    mobileView === 'preview' && Boolean(verifiedLanguages);
  const canAdvance = !browsing && sectionIndex < sectionLimit;

  const mutate = useCallback(
    (change: (current: Review) => Review) => {
      setReview((current) =>
        current?.base === base ? change(current) : current,
      );
    },
    [base, setReview],
  );

  useEffect(() => {
    const query = window.matchMedia('(max-width: 850px)');
    const update = () => setPhone(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const element = stage.current;
    if (!element || !scene) return;
    const observer = new ResizeObserver(([entry]) => {
      setSceneSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [scene]);

  useEffect(() => {
    const element = spare.current;
    if (!scene || !element) return;
    const controller = new AbortController();
    shownPreview.current = latestPreview.current;
    bridge.current = null;
    setLive(undefined);
    setError('');
    setReading(true);
    setInteractive(false);
    if (!sceneIndex) {
      element.src = 'about:blank';
      setError(
        'This preview location is unavailable in the selected language.',
      );
      setFront((slot) => 1 - slot);
      setReading(false);
      return;
    }
    async function open() {
      if (!sceneIndex || !element || !scene) return;
      function onEvent(event: PreviewEvent) {
        if (controller.signal.aborted) return;
        if (event.type === 'zoom') {
          zoomFromPreview.current?.(event);
          return;
        }
        if (!interaction.current.inspect || !scene) return;
        const { opener, occurrence, double } = event;
        if (opener && !double) {
          const opened = positions
            .get(opener.key)
            ?.find(
              ({ scene: item, rendered }) =>
                item.id !== scene.id &&
                rendered[locale] &&
                item.open?.length === 1 &&
                item.open[0] === opener.key,
            );
          if (opened) {
            if (findingsByKey.has(opener.key)) setFinding(opener.key);
            setScene(opened.scene);
            setPlacement(opened.id);
            return;
          }
        }
        if (!occurrence) return;
        const clicked = findingsByKey.get(occurrence.key);
        if (!clicked) return;
        setFinding(clicked.key);
        setPlacement(occurrence.id);
        if (
          double &&
          interaction.current.canEdit &&
          occurrence.surface === 'Text' &&
          !clicked.noteOnly
        )
          mutate((current) => verifyLine(current, clicked, locale, 'toggle'));
      }
      try {
        const { api, observed } = await loadScene(
          element,
          scene,
          locale,
          JSON.parse(shownPreview.current),
          sceneIndex,
          controller.signal,
          reload,
          onEvent,
        );
        if (controller.signal.aborted) return;
        bridge.current = api;
        setLive(observed);
      } catch (error) {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error ? error.message : 'Preview failed to load.',
          );
      } finally {
        if (!controller.signal.aborted) {
          setFront((slot) => 1 - slot);
          setReading(false);
        }
      }
    }
    void open();
    return () => controller.abort();
  }, [scene, sceneIndex, locale, reload, findingsByKey, positions, mutate]);

  useEffect(() => {
    const api = bridge.current;
    if (reading || !api || shownPreview.current === preview) return;
    shownPreview.current = preview;
    function current() {
      return bridge.current === api && shownPreview.current === preview;
    }
    void api.rewrite(JSON.parse(preview)).then(
      (observation) => {
        if (current()) setLive(observation);
      },
      (error: Error) => {
        if (current()) setError(error.message);
      },
    );
  }, [preview, reading]);

  const activePlacement =
    !reading && !interactive ? selectedPlacement?.id : undefined;
  const previewHidden = phone && mobileView === 'review';
  useEffect(() => {
    if (!previewHidden) bridge.current?.highlight(activePlacement);
  }, [activePlacement, previewHidden]);

  useEffect(() => {
    if (reading) return;
    bridge.current?.setInspecting(!interactive);
    bridge.current?.markReview(interactive ? undefined : textStatuses);
  }, [interactive, textStatuses, reading]);

  function resetSection() {
    setScene(undefined);
    setFinding('');
    setPlacement('');
    setSearch('');
  }

  function moveSection(id: string, keepSettingsOpen = false) {
    const index = sections.findIndex((item) => item.id === id);
    resetSection();
    if (!keepSettingsOpen) setSettingsOpen(false);
    if (browsing || index > sectionLimit) {
      setBrowsing(true);
      setBrowsedSection(index);
      return;
    }
    mutate((current) => ({
      ...current,
      per: { ...current.per, [base]: { ...current.per[base], section: id } },
    }));
  }

  function openPlacement(placement: Placement) {
    setScene(placement.scene);
    setPlacement(placement.id);
    if (phone) switchMobileView('preview');
    if (!placement.rendered[locale]) {
      const supported = locales.find(
        (language) => placement.rendered[language],
      );
      if (supported) setLocale(supported);
    }
  }

  function verify() {
    if (finding && canVerify)
      mutate((current) => verifyLine(current, finding, locale));
  }

  const verifyBothButton = (
    <button
      type="button"
      disabled={
        !finding ||
        !canVerify ||
        (verifiedLanguages?.en && verifiedLanguages.ja) ||
        locales.some(
          (language) =>
            verifiableWording(review, finding, language) === undefined,
        )
      }
      onClick={() =>
        finding && mutate((current) => verifyBothLines(current, finding))
      }
    >
      Verify both
    </button>
  );

  const width = scene ? widths[scene.viewport] : widths.desktop;
  const fit =
    Math.min(
      1,
      sceneSize.width / width,
      phone ? 1 : sceneSize.height / height,
    ) || 1;
  const scale = zoom || fit;
  const previewHeight =
    phone && scene?.viewport === 'mobile' && sceneSize.height > 0
      ? Math.round(sceneSize.height / fit)
      : height;

  useEffect(() => {
    const area = stage.current;
    const view = frame.current;
    if (!area || !view || reading) return;
    const controller = new AbortController();
    const zoomAt = (delta: number, x: number, y: number) => {
      const next = Math.min(4, Math.max(fit, scale * Math.exp(-delta / 500)));
      const left = (area.scrollLeft + x) / scale;
      const top = (area.scrollTop + y) / scale;
      flushSync(() => setZoom(next > fit ? next : 0));
      area.scrollLeft = left * next - x;
      area.scrollTop = top * next - y;
    };
    const options = { passive: false, signal: controller.signal };
    area.addEventListener(
      'wheel',
      (event) => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        const box = area.getBoundingClientRect();
        zoomAt(event.deltaY, event.clientX - box.left, event.clientY - box.top);
      },
      options,
    );
    zoomFromPreview.current = ({ x, y, delta }) => {
      const box = area.getBoundingClientRect();
      const frameBox = view.getBoundingClientRect();
      zoomAt(
        delta,
        frameBox.left - box.left + x * scale,
        frameBox.top - box.top + y * scale,
      );
    };
    return () => {
      controller.abort();
      zoomFromPreview.current = null;
    };
  }, [fit, scale, reading]);
  const qualified = search
    ? sectionFindings.filter(({ key }) =>
        key.toLowerCase().includes(search.toLowerCase()),
      )
    : sectionFindings;
  const previousFinding = finding && qualified[qualified.indexOf(finding) - 1];
  const nextFinding = finding && qualified[qualified.indexOf(finding) + 1];
  const findingIndex = finding ? sectionFindings.indexOf(finding) : -1;
  const pendingKeys = new Set(
    sectionFindings
      .filter(
        ({ key, original }) =>
          original[base][locale] !== undefined &&
          reviewStatusByKey.get(key) === 'pending',
      )
      .map(({ key }) => key),
  );
  const previousPending = sectionFindings.findLast(
    ({ key }, index) => index < findingIndex && pendingKeys.has(key),
  );
  const nextPending = sectionFindings.find(
    ({ key }, index) => index > findingIndex && pendingKeys.has(key),
  );

  function openFinding(key: string, locate = false) {
    if (phone && document.activeElement instanceof HTMLTextAreaElement)
      document.activeElement.blur();
    setFinding(key);
    setPlacement('');
    if (
      (phone || locate) &&
      !live?.occurrences.some((item) => item.key === key)
    ) {
      const locations = positions
        .get(key)
        ?.filter(
          ({ scene: item, rendered }) =>
            item.sectionId === section.id && rendered[locale],
        );
      const viewport = scene?.viewport ?? (phone ? 'mobile' : 'desktop');
      const location =
        locations?.find(({ scene: item }) => item === scene) ??
        locations?.find(({ scene: item }) => item.viewport === viewport) ??
        locations?.[0];
      if (location) {
        setScene(location.scene);
        setPlacement(location.id);
      }
    }
  }

  const pendingNavigation = (
    <ReviewArrows
      label={`unverified ${locale === 'en' ? 'English' : 'Japanese'} key`}
      previous={
        previousPending && (() => openFinding(previousPending.key, true))
      }
      next={nextPending && (() => openFinding(nextPending.key, true))}
    >
      <span className="lr-pending-count">
        Unverified{' '}
        <small>
          {languages[locale]} · {pendingKeys.size} left
        </small>
      </span>
    </ReviewArrows>
  );

  function switchMobileView(view: typeof mobileView) {
    if (document.activeElement instanceof HTMLTextAreaElement)
      document.activeElement.blur();
    setMobileView(view);
  }

  return (
    <div className="lr-responsive" data-mobile-view={mobileView}>
      <button
        type="button"
        className="lr-settings-toggle"
        aria-controls="locale-review-settings"
        aria-expanded={settingsOpen}
        onClick={() => setSettingsOpen(!settingsOpen)}
      >
        <span>Review settings</span>
        <small className="lr-section-status" data-verification={status}>
          {sectionIndex + 1} of {sections.length} · {sectionStatus}
        </small>
      </button>
      <div
        className="lr-controls"
        id="locale-review-settings"
        data-mobile-open={settingsOpen}
      >
        <label>
          Section
          <select
            aria-label="Section"
            data-verification={status}
            value={section.id}
            onChange={(event) => moveSection(event.target.value)}
          >
            {sections.map((item, index) => {
              const { pending, total } = progress[index];
              const label = total
                ? pending.size
                  ? `${total - pending.size}/${total} verified`
                  : 'Complete'
                : 'No keys to verify';
              return (
                <option
                  key={item.id}
                  value={item.id}
                  data-verification={
                    total ? (pending.size ? 'pending' : 'verified') : undefined
                  }
                >
                  {index + 1}. {item.name} · {label}
                </option>
              );
            })}
          </select>
        </label>
        <ReviewArrows
          label={`${sectionFilter} section`}
          previous={
            previousSection === undefined
              ? undefined
              : () => moveSection(sections[previousSection].id, true)
          }
          next={
            nextSection === undefined
              ? undefined
              : () => moveSection(sections[nextSection].id, true)
          }
        >
          <select
            aria-label="Jump between sections"
            value={sectionFilter}
            onChange={(event) =>
              setSectionFilter(
                event.target.value === 'completed' ? 'completed' : 'incomplete',
              )
            }
          >
            <option value="incomplete">Incomplete sections</option>
            <option value="completed">Completed sections</option>
          </select>
        </ReviewArrows>
        <label>
          Snapshot
          <select
            aria-label="Snapshot"
            value={base}
            onChange={(event) => {
              resetSection();
              setReview({ ...review, base: event.target.value as Snapshot });
            }}
          >
            {snapshots.map((snapshot) => (
              <option key={snapshot} value={snapshot}>
                {inventory.bases[snapshot]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!canAdvance}
          onClick={() => moveSection(sections[sectionIndex + 1].id)}
        >
          Next section
        </button>
        {!browsing && (
          <button
            type="button"
            onClick={() => {
              resetSection();
              setBrowsedSection(reviewSectionIndex);
              setBrowsing(true);
              setSettingsOpen(false);
            }}
          >
            Browse inventory
          </button>
        )}
      </div>
      {browsing && (
        <div className="lr-status lr-browse-status">
          <span>Read-only browsing</span>
          <button
            type="button"
            onClick={() => {
              resetSection();
              setBrowsing(false);
              setSettingsOpen(false);
            }}
          >
            Return to review
          </button>
        </div>
      )}
      {error && (
        <p className="lr-status lr-warning" role="alert">
          {error}
        </p>
      )}
      <div className="lr-workspace">
        <section className="lr-preview" aria-label="Polycord preview">
          <button
            type="button"
            className="lr-preview-toggle"
            aria-controls="locale-review-preview-options"
            aria-expanded={previewOptionsOpen}
            onClick={() => setPreviewOptionsOpen(!previewOptionsOpen)}
          >
            <span>Preview options</span>
            <small>{scene?.state}</small>
          </button>
          <div
            className="lr-preview-controls"
            id="locale-review-preview-options"
            data-mobile-open={previewOptionsOpen}
          >
            <label>
              Preview
              <select
                aria-label="Preview"
                value={scene?.id ?? ''}
                onChange={(event) => {
                  setScene(
                    previewScenes.find(({ id }) => id === event.target.value),
                  );
                  setPlacement('');
                }}
              >
                {previewScenes.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.route} · {item.state} · {item.viewport}
                  </option>
                ))}
              </select>
            </label>
            <div className="lr-desktop-language">
              <LanguagePicker locale={locale} onChange={setLocale} />
            </div>
            <button
              type="button"
              aria-pressed={interactive}
              disabled={reading || !scene}
              onClick={() => {
                if (interactive) setReload((value) => value + 1);
                setInteractive(!interactive);
              }}
            >
              {interactive ? 'Resume inspection' : 'Interact with preview'}
            </button>
            <span className="lr-zoom">
              {zoom ? `${Math.round(zoom * 100)}%` : 'Ctrl + scroll to zoom'}
              {zoom > 0 && (
                <button type="button" onClick={() => setZoom(0)}>
                  Fit
                </button>
              )}
            </span>
            <fieldset className="lr-touch-zoom" aria-label="Preview zoom">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={scale <= fit}
                onClick={() => setZoom(Math.max(fit, scale / 1.25))}
              >
                −
              </button>
              <button type="button" onClick={() => setZoom(0)}>
                Fit
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={scale >= 4}
                onClick={() => setZoom(Math.min(4, scale * 1.25))}
              >
                +
              </button>
            </fieldset>
          </div>
          {!reading && !interactive && textStatuses.size > 0 && (
            <div className="lr-review-legend">
              <span data-locale-review-status="pending">Needs review</span>
              <span data-locale-review-status="verified">Verified</span>
              {!browsing && (
                <span className="lr-pointer-tip">
                  Double-click copy to toggle verification
                </span>
              )}
            </div>
          )}
          {scene ? (
            <div
              className="lr-stage"
              ref={stage}
              aria-busy={reading}
              data-zoomed={zoom > 0 || undefined}
            >
              <div
                className="lr-frame-box"
                style={{
                  width: width * scale,
                  height: zoom || phone ? previewHeight * scale : undefined,
                }}
              >
                {[0, 1].map((slot) => (
                  <iframe
                    key={slot}
                    ref={slot === front ? frame : spare}
                    title="Polycord fixture"
                    style={{
                      width,
                      height: previewHeight,
                      transform: `scale(${scale})`,
                      visibility: slot === front ? undefined : 'hidden',
                    }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="lr-status">This section contains audit notes.</p>
          )}
        </section>
        <aside className="lr-inspector" aria-label="Copy and placements">
          <div className="lr-inspector-head">
            <h2>Copy and placements</h2>
            <small>
              {findingIndex >= 0
                ? `Key ${findingIndex + 1} of ${sectionFindings.length}`
                : `${sectionFindings.length} findings`}
            </small>
          </div>
          <label className="lr-field">
            Find a key
            <input
              type="search"
              placeholder="Filter by translation key"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {finding && (
            <>
              <div className="lr-field">
                Finding
                <div className="lr-finding-key">
                  <button
                    type="button"
                    className="lr-step lr-desktop-step"
                    aria-label="Previous finding"
                    disabled={!previousFinding}
                    onClick={() =>
                      previousFinding && openFinding(previousFinding.key)
                    }
                  >
                    <MdChevronLeft aria-hidden="true" />
                  </button>
                  <select
                    aria-label="Finding"
                    value={finding.key}
                    onChange={(event) => openFinding(event.target.value)}
                  >
                    {!qualified.includes(finding) && (
                      <option value={finding.key}>{finding.key}</option>
                    )}
                    {qualified.map(({ key }) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="lr-step lr-desktop-step"
                    aria-label="Next finding"
                    disabled={!nextFinding}
                    onClick={() => nextFinding && openFinding(nextFinding.key)}
                  >
                    <MdChevronRight aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(finding.key)
                        .then(() => setCopiedKey(finding.key))
                    }
                  >
                    {copiedKey === finding.key ? 'Copied' : 'Copy key'}
                  </button>
                </div>
              </div>
              <div className="lr-pending-navigation">{pendingNavigation}</div>
              <WordingEditor
                key={`${base}:${finding.key}`}
                finding={finding}
                review={review}
                readOnly={browsing}
                onChoose={(choice) =>
                  mutate((current) =>
                    updateWording(current, {
                      picks: {
                        ...current.per[base].picks,
                        [finding.key]: choice,
                      },
                    }),
                  )
                }
              />
              {!finding.noteOnly && (
                <div className="lr-line-checks">
                  <div className="lr-line-status">
                    {locales.map((language) => (
                      <LineStatus
                        key={language}
                        review={review}
                        finding={finding}
                        locale={language}
                      />
                    ))}
                  </div>
                  <div className="lr-desktop-verify">
                    <button
                      type="button"
                      className="lr-primary"
                      disabled={!canVerify || currentVerified}
                      onClick={verify}
                    >
                      Verify this line in{' '}
                      {locale === 'en' ? 'English' : 'Japanese'}
                    </button>
                    {verifyBothButton}
                  </div>
                  {occurrence?.surface === 'Browser confirmation' && (
                    <button
                      type="button"
                      onClick={() => bridge.current?.showConfirmation()}
                    >
                      Show browser prompt
                    </button>
                  )}
                </div>
              )}
              {!interactive && inspectable.length > 0 && (
                <details className="lr-detail">
                  <summary>
                    Inspect accessibility and attributes
                    {pendingAttributes.size > 0 && (
                      <small className="lr-attribute-count">
                        {' '}
                        · {pendingAttributes.size} to review
                      </small>
                    )}
                  </summary>
                  {inspectable.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFinding(item.key);
                        setPlacement(item.id);
                      }}
                      onDoubleClick={() => {
                        const clicked = findingsByKey.get(item.key);
                        if (canEdit && clicked)
                          mutate((current) =>
                            verifyLine(current, clicked, locale, 'toggle'),
                          );
                      }}
                    >
                      {item.surface} ·{' '}
                      <span
                        data-locale-review-status={reviewStatusByKey.get(
                          item.key,
                        )}
                      >
                        {item.text}
                      </span>
                      <small>{item.key}</small>
                    </button>
                  ))}
                </details>
              )}
              <div className="lr-placements">
                {!finding.noteOnly && (
                  <h3>
                    Locations <small>{placements.length}</small>
                  </h3>
                )}
                {!finding.noteOnly &&
                  locales.some(
                    (language) =>
                      !placements.some(({ rendered }) => rendered[language]),
                  ) && (
                    <p className="lr-warning">
                      Some languages have no mapped preview location.
                    </p>
                  )}
                {placements.map((placement) => (
                  <button
                    className="lr-placement"
                    key={placement.id}
                    type="button"
                    aria-pressed={selectedPlacement?.id === placement.id}
                    onClick={() => openPlacement(placement)}
                  >
                    {placement.scene.state} · {placement.scene.viewport} ·{' '}
                    {placement.surface}
                    <small>
                      {placement.scene.route} · {placement.scene.section}
                      {live?.occurrences.find(({ id }) => id === placement.id)
                        ?.text && (
                        <>
                          {' '}
                          ·{' '}
                          {
                            live.occurrences.find(
                              ({ id }) => id === placement.id,
                            )?.text
                          }
                        </>
                      )}
                    </small>
                  </button>
                ))}
                {finding.location && (
                  <details className="lr-detail">
                    <summary>Locations from checkpoint</summary>
                    {finding.location.pages.map(([name, route]) => {
                      const href = localRoute(locale, route);
                      return (
                        href && (
                          <div key={route}>
                            <a href={href} target="_blank" rel="noreferrer">
                              {name} <code>{route || '/'}</code>
                            </a>
                          </div>
                        )
                      );
                    })}
                    {finding.location.steps.map((step) => (
                      <p key={step}>{step}</p>
                    ))}
                  </details>
                )}
              </div>
            </>
          )}
          <details className="lr-detail lr-rules">
            <summary>Shared wording rules</summary>
            {inventory.rules.map((rule) => (
              <label key={rule.id} className="lr-field">
                {rule.label}
                <select
                  disabled={browsing}
                  value={state.terms[rule.id] ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    mutate((current) =>
                      updateWording(current, {
                        terms: { ...current.per[base].terms, [rule.id]: value },
                      }),
                    );
                  }}
                >
                  <option value="">Undecided</option>
                  {rule.options.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                {rule.options.find(({ id }) => id === state.terms[rule.id])
                  ?.requires && (
                  <small className="lr-warning">
                    {
                      rule.options.find(({ id }) => id === state.terms[rule.id])
                        ?.requires
                    }
                  </small>
                )}
              </label>
            ))}
          </details>
        </aside>
      </div>
      <nav className="lr-mobile-bar" aria-label="Mobile review controls">
        <div
          className="lr-mobile-actions"
          data-verification={showMobileVerification || undefined}
        >
          <LanguagePicker
            locale={locale}
            onChange={setLocale}
            reviewed={verifiedLanguages}
          />
          {showMobileVerification ? (
            <>
              <button
                type="button"
                className="lr-primary"
                disabled={!canVerify || currentVerified}
                aria-label={
                  currentVerified
                    ? 'Verified'
                    : `Verify ${locale === 'en' ? 'English' : 'Japanese'}`
                }
                onClick={verify}
              >
                {currentVerified ? 'Verified' : 'Verify'}
              </button>
              {verifyBothButton}
            </>
          ) : (
            <button
              type="button"
              disabled={!canAdvance}
              onClick={() => moveSection(sections[sectionIndex + 1].id)}
            >
              Next section
            </button>
          )}
        </div>
        <div className="lr-mobile-navigation">
          <button
            type="button"
            className="lr-step"
            aria-label="Previous finding"
            disabled={!previousFinding}
            onClick={() => previousFinding && openFinding(previousFinding.key)}
          >
            <MdChevronLeft aria-hidden="true" />
          </button>
          <fieldset className="lr-mobile-views" aria-label="Open view">
            <button
              type="button"
              aria-pressed={mobileView === 'review'}
              onClick={() => switchMobileView('review')}
            >
              Review
            </button>
            <button
              type="button"
              aria-pressed={mobileView === 'preview'}
              onClick={() => switchMobileView('preview')}
            >
              Preview
            </button>
          </fieldset>
          <button
            type="button"
            className="lr-step"
            aria-label="Next finding"
            disabled={!nextFinding}
            onClick={() => nextFinding && openFinding(nextFinding.key)}
          >
            <MdChevronRight aria-hidden="true" />
          </button>
        </div>
        {finding && pendingNavigation}
      </nav>
    </div>
  );
}

export function LocaleReviewer() {
  const [review, showReview] = useState<Review | null>(null);
  const [importing, setImporting] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [catalogue, setCatalogue] = useState<Catalogue>();
  const [catalogueError, setCatalogueError] = useState('');
  const session = useRef<ReturnType<typeof connectReview> | null>(null);
  const setReview = useCallback<SetReview>(
    (update) => session.current?.edit(update),
    [],
  );
  useEffect(() => {
    let opened = false;
    const connection = connectReview({
      onReview: (next) => {
        showReview(next);
        if (next && !opened) setImporting(false);
        opened = Boolean(next);
      },
      onReady: (next) => {
        setImporting(!next);
        setLoading(false);
      },
      onStatus: setSyncStatus,
      onStorageError: setStorageError,
    });
    session.current = connection;
    void fetch('/placements.json')
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        setCatalogue(await response.json());
      })
      .catch(() =>
        setCatalogueError(
          'The preview index could not be opened. Restart the locale reviewer to rebuild it.',
        ),
      );
    return () => {
      connection.close();
      session.current = null;
    };
  }, []);

  return (
    <main className="lr-app">
      <header className="lr-header">
        <div>
          <span>Polycord</span>
          <h1>Visual locale review</h1>
        </div>
        {review && (
          <>
            <button
              type="button"
              className="lr-files-toggle"
              aria-controls="locale-review-files"
              aria-expanded={filesOpen}
              onClick={() => setFilesOpen(!filesOpen)}
            >
              Files
            </button>
            <div
              className="lr-file-actions"
              id="locale-review-files"
              data-mobile-open={filesOpen || importing}
            >
              <button type="button" onClick={() => setImporting(!importing)}>
                {importing ? 'Close import' : 'Import checkpoint'}
              </button>
              <button
                type="button"
                disabled={!catalogue}
                onClick={() => catalogue && exportReview(review, catalogue)}
              >
                Export review
              </button>
            </div>
          </>
        )}
      </header>
      {syncStatus && <output className="lr-sync-status">{syncStatus}</output>}
      {storageError && (
        <p className="lr-status lr-warning" role="alert">
          {storageError}
        </p>
      )}
      {catalogueError && (
        <p className="lr-status lr-warning" role="alert">
          {catalogueError}
        </p>
      )}
      {(loading || (!catalogue && !catalogueError)) && (
        <output className="lr-status">Opening the locale reviewer…</output>
      )}
      {Boolean(catalogue?.errors.length) && (
        <details className="lr-status lr-warning">
          <summary>
            {catalogue?.errors.length} preview locations could not be indexed
          </summary>
          {catalogue?.errors.map(({ scene, locale, reason }) => (
            <p key={`${scene}:${locale}`}>
              {languages[locale]} · {reason}
            </p>
          ))}
        </details>
      )}
      {importing && (
        <CheckpointImport
          existing={Boolean(review)}
          onImport={(next) => {
            setReview(next);
            setImporting(false);
          }}
        />
      )}
      {review && catalogue && !importing && (
        <Workspace
          review={review}
          setReview={setReview}
          catalogue={catalogue}
        />
      )}
    </main>
  );
}
