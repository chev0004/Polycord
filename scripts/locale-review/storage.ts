import {
  applyJapaneseWording,
  type Inventory,
  type JapaneseWordingUpdate,
  type Review,
  type SharedReview,
} from './review-state';
import { unusedKeys } from './unused';

let database: Promise<IDBDatabase> | undefined;
let savedInventory: Inventory | undefined;
let savedShared: SharedReview | undefined;

function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('polycord-locale-review', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('review');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

function legacyReview(): Review | null {
  try {
    const state: Review | null = JSON.parse(
      localStorage.getItem('polycord-visual-locale-review-v1') ?? 'null',
    );
    if (!state) return null;
    const per = {} as Review['per'];
    for (const base of ['develop', 'now'] as const) {
      const { picks, terms, section } = state.per[base];
      per[base] = {
        picks: Object.fromEntries(
          Object.entries(picks).filter(([key]) => !unusedKeys.has(key)),
        ),
        terms,
        section,
        checks: {},
      };
    }
    return {
      inventory: {
        ...state.inventory,
        issues: state.inventory.issues.filter(
          ({ key }) => !unusedKeys.has(key),
        ),
      },
      base: state.base,
      per,
    };
  } catch {
    return null;
  }
}

export async function loadReview(): Promise<{
  review: Review | null;
  shared: SharedReview | undefined;
}> {
  const [db, update] = await Promise.all([open(), readWordingUpdate()]);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      'review',
      update ? 'readwrite' : 'readonly',
    );
    const store = transaction.objectStore('review');
    const inventory = store.get('inventory');
    const shared = store.get('shared');
    const progress = store.get('progress');
    const updateKey = update && `wording-update:${update.id}`;
    const applied = updateKey ? store.get(updateKey) : undefined;
    let result: Review | null = null;
    let updateError: unknown;
    const latest = applied ?? progress;
    latest.onsuccess = () => {
      if (!inventory.result || !progress.result) {
        result = legacyReview();
        return;
      }
      const saved: Review = { inventory: inventory.result, ...progress.result };
      result = saved;
      if (!update || !updateKey || applied?.result) return;
      try {
        result = applyJapaneseWording(saved, update);
        const { inventory: adjusted, ...choices } = result;
        store.put(adjusted, 'inventory');
        store.put(choices, 'progress');
        store.put(true, updateKey);
      } catch (error) {
        updateError = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => {
      savedInventory = result?.inventory;
      savedShared = shared.result;
      resolve({ review: result, shared: savedShared });
    };
    transaction.onabort = () => reject(updateError ?? transaction.error);
  });
}

async function readWordingUpdate(): Promise<JapaneseWordingUpdate | null> {
  try {
    const response = await fetch('/review-wording.json', { cache: 'no-store' });
    if (response.status !== 200) return null;
    const update = (await response.json()) as JapaneseWordingUpdate;
    return update.id && update.area && update.ja ? update : null;
  } catch {
    return null;
  }
}

export async function saveReview(
  { inventory, ...progress }: Review,
  shared?: SharedReview,
) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('review', 'readwrite');
    const store = transaction.objectStore('review');
    if (inventory !== savedInventory) store.put(inventory, 'inventory');
    if (shared && shared !== savedShared) store.put(shared, 'shared');
    store.put(progress, 'progress');
    transaction.oncomplete = () => {
      savedInventory = inventory;
      savedShared = shared;
      resolve();
    };
    transaction.onabort = () => reject(transaction.error);
  });
}
