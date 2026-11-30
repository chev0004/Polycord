import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import en from '@/locales/en.json';
import ja from '@/locales/ja.json';
import { unusedKeys } from './unused';

export const locales = ['en', 'ja'] as const;
export const snapshots = ['develop', 'now'] as const;
export type Locale = (typeof locales)[number];
export type Snapshot = (typeof snapshots)[number];
export type Wording = Partial<Record<Locale, string>>;

type Variant = Wording & {
  id: string;
  label: string;
  byBase?: Partial<Record<Snapshot, Wording>>;
};

export type Finding = {
  key: string;
  area: string;
  original: Record<Snapshot, Wording>;
  options: Record<string, Wording>;
  variants?: Variant[];
  refs: number[];
  noteOnly?: boolean;
  location?: { pages: [string, string][]; steps: string[] };
};

type RuleOption = {
  id: string;
  label: string;
  patch?: Record<string, Wording>;
  patterns?: Partial<Record<Locale, [string, string][]>>;
  style?: 'sentence' | 'compact';
  requires?: string;
};

export type Inventory = {
  issues: Finding[];
  rules: { id: string; label: string; keys: string[]; options: RuleOption[] }[];
  notes: { src: string; body: string }[];
  bases: Record<Snapshot, string>;
};

export type Choice = {
  source?: string;
  sources?: Partial<Record<Locale, string>>;
  text?: Wording;
};
export type Occurrence = {
  id: string;
  key: string;
  surface: string;
  text: string;
};
export type Observation = { occurrences: Occurrence[] };
export type SnapshotReview = {
  picks: Record<string, Choice>;
  terms: Record<string, string>;
  checks: Record<string, Wording>;
  section: string;
};
export type Review = {
  inventory: Inventory;
  base: Snapshot;
  per: Record<Snapshot, SnapshotReview>;
};
export type SharedReview = { revision: number; review: Review | null };

const sources: Record<string, string> = {
  C: 'codex',
  L: 'claude',
  K: 'keep',
  S: 'shared',
  E: 'custom',
};

type LegacyReview = {
  version: number;
  toneRevision: number;
  packed?: boolean;
  base: Snapshot;
  per: Partial<
    Record<
      Snapshot,
      {
        terms?: Record<string, string>;
        picks?: Record<string, Choice> | [number, string, Wording?][];
      }
    >
  >;
};

export function readCheckpoint(html: string, progress: string): Review {
  const packet = html.match(
    /<script\b[^>]*\bid=["']lr-data["'][^>]*>([\s\S]*?)<\/script>/,
  );
  if (!packet)
    throw new Error('Choose the saved locale-review-live.html file.');
  const inventory: Inventory = JSON.parse(packet[1]);
  if (
    !Array.isArray(inventory.issues) ||
    !inventory.issues.length ||
    !Array.isArray(inventory.rules) ||
    !Array.isArray(inventory.notes) ||
    !inventory.bases ||
    new Set(inventory.issues.map(({ key }) => key)).size !==
      inventory.issues.length
  ) {
    throw new Error('The saved review inventory is invalid.');
  }
  const saved = JSON.parse(progress);
  const model: LegacyReview = saved?.modelContent ?? saved;
  if (model?.version !== 1 || !model.per || !snapshots.includes(model.base)) {
    throw new Error('Choose the matching locale-review-progress.json file.');
  }

  const keys = new Set(inventory.issues.map(({ key }) => key));
  const per = {} as Review['per'];
  for (const base of snapshots) {
    const savedReview = model.per[base];
    const entries = savedReview?.picks ?? {};
    const picks = Array.isArray(entries)
      ? Object.fromEntries(
          entries.map(([id, source, text]) => {
            const finding = inventory.issues[id];
            if (!finding)
              throw new Error(
                'The saved review and progress files do not match.',
              );
            return [
              finding.key,
              { source: sources[source] ?? source, ...(text && { text }) },
            ];
          }),
        )
      : entries;
    if (Object.keys(picks).some((key) => !keys.has(key))) {
      throw new Error('The saved review and progress files do not match.');
    }
    per[base] = {
      picks: Object.fromEntries(
        Object.entries(picks).filter(([key]) => !unusedKeys.has(key)),
      ),
      terms: {
        ...savedReview?.terms,
        ...(model.toneRevision !== 1 && {
          case: 'sentence',
          polish: 'compact',
        }),
      },
      checks: {},
      section: 'profile-privacy',
    };
  }
  return shareLines({
    inventory: {
      ...inventory,
      issues: inventory.issues.filter(({ key }) => !unusedKeys.has(key)),
    },
    base: model.base,
    per,
  });
}

const sharedKeys = (review: Review) =>
  review.inventory.issues.map(({ key }) => key);

export function shareLines(review: Review): Review {
  const keys = sharedKeys(review);
  const fill = (from: SnapshotReview, to: SnapshotReview): SnapshotReview => ({
    ...to,
    picks: {
      ...Object.fromEntries(
        keys.flatMap((key) =>
          from.picks[key] ? [[key, from.picks[key]]] : [],
        ),
      ),
      ...to.picks,
    },
    checks: {
      ...to.checks,
      ...Object.fromEntries(
        keys.flatMap((key) =>
          from.checks[key]
            ? [[key, { ...from.checks[key], ...to.checks[key] }]]
            : [],
        ),
      ),
    },
    terms: { ...from.terms, ...to.terms },
  });
  const { develop, now } = review.per;
  return {
    ...review,
    per: { develop: fill(now, develop), now: fill(develop, now) },
  };
}

function mirror(review: Review): Review {
  const from = review.per[review.base];
  const other = review.base === 'develop' ? 'now' : 'develop';
  const to = {
    ...review.per[other],
    picks: { ...review.per[other].picks },
    checks: { ...review.per[other].checks },
    terms: from.terms,
  };
  for (const key of sharedKeys(review)) {
    if (from.picks[key]) to.picks[key] = from.picks[key];
    else delete to.picks[key];
    if (from.checks[key]) to.checks[key] = from.checks[key];
    else delete to.checks[key];
  }
  return { ...review, per: { ...review.per, [other]: to } };
}

export function choiceOptions(
  inventory: Inventory,
  finding: Finding,
  base: Snapshot,
) {
  return [
    { id: 'keep', label: 'Keep original' },
    { id: 'shared', label: 'Use shared wording' },
    ...['codex', 'claude'].flatMap((id) => {
      const label = id === 'codex' ? 'Codex' : 'Claude';
      const hasNotes = finding.refs.some(
        (index) => inventory.notes[index]?.src === label,
      );
      return hasNotes || finding.options[id]
        ? [{ id, label, ...finding.options[id] }]
        : [];
    }),
    ...(finding.variants ?? []).map((option) => ({
      ...option,
      ...option.byBase?.[base],
      id: `alt:${option.id}`,
    })),
    { id: 'custom', label: 'Custom wording' },
  ] as (Wording & { id: string; label: string })[];
}

function sentenceCase(value: string) {
  return value.replace(/\b[A-Za-z]+\b/g, (word, index) => {
    if (
      /^(Discord|Polycord|Supporter|Discover|Discovery|ID|API|AM|PM|UTC)$/.test(
        word,
      )
    )
      return word;
    return index === 0
      ? word[0].toUpperCase() + word.slice(1).toLowerCase()
      : word.toLowerCase();
  });
}

function compactJapanese(value: string) {
  return value.replace(
    /^([^。！？\n]+(?:を|に|で|から)(?:表示|非表示|反映|設定|共有|保存|コピー|管理|通知|記録|選択|変更|追加|利用|確認|解除|参加|検索|削除|適用))(?:する|します)。?(?![\s\S])/u,
    '$1',
  );
}

function messageSignature(message: string) {
  const signature = new Set<string>();
  function visit(nodes: ReturnType<typeof parse>) {
    for (const node of nodes) {
      if (node.type === TYPE.literal) continue;
      if (node.type === TYPE.pound) continue;
      signature.add(`${node.type}:${node.value}`);
      if (node.type === TYPE.tag) visit(node.children);
      if (node.type === TYPE.plural || node.type === TYPE.select) {
        for (const option of Object.values(node.options)) visit(option.value);
      }
    }
  }
  visit(parse(message));
  return [...signature].sort().join(',');
}

export function wordingError(original: string, proposed: string) {
  if (original === proposed) return '';
  try {
    return messageSignature(original) === messageSignature(proposed)
      ? ''
      : 'Preserve the original placeholders and formatting tags.';
  } catch {
    return 'Check the message braces, plural branches, and formatting tags.';
  }
}

const shipped: Record<Locale, unknown> = { en, ja };

function shippedMessage(key: string, locale: Locale) {
  const message = key
    .split('.')
    .reduce(
      (node, name) => (node as Record<string, unknown> | undefined)?.[name],
      shipped[locale],
    );
  return typeof message === 'string' ? message : undefined;
}

export function lineError(
  finding: Finding,
  base: Snapshot,
  locale: Locale,
  proposed: string,
) {
  const errors = [
    finding.original[base][locale],
    shippedMessage(finding.key, locale),
  ].flatMap((message) =>
    message === undefined ? [] : [wordingError(message, proposed)],
  );
  return errors.includes('') ? '' : errors[0];
}

export const lineSource = (choice: Choice | undefined, locale: Locale) =>
  choice?.sources?.[locale] ?? choice?.source;

export function pickLine(
  choice: Choice | undefined,
  locale: Locale,
  source: string,
  text?: string,
): Choice {
  return {
    sources: {
      ...Object.fromEntries(
        locales.map((line) => [line, lineSource(choice, line)]),
      ),
      [locale]: source,
    },
    text:
      text === undefined ? choice?.text : { ...choice?.text, [locale]: text },
  };
}

export type JapaneseWordingUpdate = {
  id: string;
  area: string;
  ja: Record<string, string>;
};

export function applyJapaneseWording(
  review: Review,
  { area, ja }: JapaneseWordingUpdate,
): Review {
  const issues = [...review.inventory.issues];
  const findings = Object.entries(ja).map(([key, text]) => {
    let finding = issues.find((item) => item.key === key);
    if (!finding) {
      const en = shippedMessage(key, 'en');
      const ja = shippedMessage(key, 'ja');
      if (en === undefined || ja === undefined)
        throw new Error(`Unknown locale key: ${key}`);
      const original = { en, ja };
      finding = {
        key,
        area,
        original: { develop: original, now: original },
        options: {},
        refs: [],
      };
      issues.push(finding);
    }
    return { finding, text };
  });

  function updateSnapshot(base: Snapshot): SnapshotReview {
    const current = review.per[base];
    const picks = { ...current.picks };
    const checks = { ...current.checks };
    for (const { finding, text } of findings) {
      if (finding.original[base].ja === undefined) continue;
      const error = lineError(finding, base, 'ja', text);
      if (error) throw new Error(`${finding.key}: ${error}`);
      const key = finding.key;
      picks[key] = pickLine(picks[key], 'ja', 'custom', text);
      if (checks[key]?.ja !== undefined && checks[key].ja !== text) {
        const { ja: _, ...remaining } = checks[key];
        checks[key] = remaining;
      }
    }
    return { ...current, picks, checks };
  }

  return {
    ...review,
    inventory: { ...review.inventory, issues },
    per: { develop: updateSnapshot('develop'), now: updateSnapshot('now') },
  };
}

export function wording(
  review: Review,
  finding: Finding,
  choice = review.per[review.base].picks[finding.key],
): Wording {
  const { base, inventory } = review;
  const original = finding.original[base];
  const options = choiceOptions(inventory, finding, base);
  const rules = inventory.rules
    .filter(({ keys }) => keys.includes(finding.key))
    .flatMap((rule) =>
      rule.options.filter(({ id }) => id === review.per[base].terms[rule.id]),
    );
  const result: Wording = {};
  for (const locale of locales) {
    if (original[locale] === undefined) continue;
    const source = lineSource(choice, locale);
    const explicit =
      source === 'keep'
        ? original[locale]
        : source === 'custom'
          ? choice?.text?.[locale]
          : undefined;
    if (explicit !== undefined) {
      result[locale] = explicit;
      continue;
    }
    const candidate = options.find(({ id }) => id === source);
    let message = candidate?.[locale] ?? original[locale];
    for (const rule of rules) {
      if (candidate?.[locale] === undefined)
        message = rule.patch?.[finding.key]?.[locale] ?? message;
      for (const [pattern, value] of rule.patterns?.[locale] ?? []) {
        message = message.replace(new RegExp(pattern, 'g'), value);
      }
      if (rule.style === 'sentence' && locale === 'en')
        message = sentenceCase(message);
      if (rule.style === 'compact' && locale === 'ja')
        message = compactJapanese(message);
    }
    result[locale] = message;
  }
  return result;
}

export function updateWording(
  review: Review,
  update: Pick<SnapshotReview, 'picks'> | Pick<SnapshotReview, 'terms'>,
): Review {
  const previous = review.per[review.base];
  const current = { ...previous, ...update, checks: { ...previous.checks } };
  const next = { ...review, per: { ...review.per, [review.base]: current } };
  for (const finding of review.inventory.issues) {
    const check = previous.checks[finding.key];
    if (!check) continue;
    const before = wording(review, finding);
    const after = wording(next, finding);
    const remaining = { ...check };
    for (const locale of locales) {
      if (before[locale] !== after[locale]) delete remaining[locale];
    }
    current.checks[finding.key] = remaining;
  }
  return mirror(next);
}

export function verified(review: Review, finding: Finding, locale: Locale) {
  const selected = wording(review, finding)[locale];
  return (
    selected !== undefined &&
    review.per[review.base].checks[finding.key]?.[locale] === selected
  );
}

export function verifiableWording(
  review: Review,
  finding: Finding,
  locale: Locale,
) {
  const selected = wording(review, finding)[locale];
  const original = finding.original[review.base][locale];
  if (
    selected === undefined ||
    original === undefined ||
    lineError(finding, review.base, locale, selected)
  )
    return undefined;
  return selected;
}

export function verifyBothLines(review: Review, finding: Finding): Review {
  if (
    !locales.every(
      (locale) => verifiableWording(review, finding, locale) !== undefined,
    )
  )
    return review;
  return locales.reduce(
    (current, locale) => verifyLine(current, finding, locale),
    review,
  );
}

export function verifyLine(
  review: Review,
  finding: Finding,
  locale: Locale,
  mode: 'verify' | 'toggle' = 'verify',
): Review {
  const selected = verifiableWording(review, finding, locale);
  if (selected === undefined) return review;
  const state = review.per[review.base];
  const unverify =
    mode === 'toggle' && state.checks[finding.key]?.[locale] === selected;
  const checks = { ...state.checks };
  for (const same of review.inventory.issues) {
    if (
      wording(review, same)[locale] !== selected ||
      same.original[review.base][locale] === undefined ||
      lineError(same, review.base, locale, selected)
    )
      continue;
    const line = { ...checks[same.key] };
    if (unverify) delete line[locale];
    else line[locale] = selected;
    checks[same.key] = line;
  }
  return mirror({
    ...review,
    per: { ...review.per, [review.base]: { ...state, checks } },
  });
}

export function previewWording(review: Review, locale: Locale) {
  return Object.fromEntries(
    review.inventory.issues.flatMap((finding) => {
      const original = finding.original[review.base][locale];
      if (original === undefined) return [];
      const proposed = wording(review, finding)[locale] ?? original;
      return [
        [
          finding.key,
          lineError(finding, review.base, locale, proposed)
            ? original
            : proposed,
        ],
      ];
    }),
  );
}

export function available(finding: Finding, base: Snapshot) {
  return (
    finding.noteOnly ||
    locales.some((locale) => finding.original[base][locale] !== undefined)
  );
}
