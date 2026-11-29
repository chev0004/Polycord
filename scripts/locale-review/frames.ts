import {
  type PreviewCommand,
  type PreviewEvent,
  type PreviewReply,
  previewConnect,
  previewReady,
} from './frame-messages';
import type { Scene, SceneIndex } from './placements';
import type { ReviewStatus } from './preview';
import type { Locale, Observation } from './review-state';

export const widths = { desktop: 1120, mobile: 390 };
export const height = 900;

function connect(
  port: MessagePort,
  signal: AbortSignal,
  onEvent: (event: PreviewEvent) => void,
) {
  let sequence = 0;
  const pending = new Map<number, (reply: Observation | Error) => void>();
  function send(command: PreviewCommand) {
    port.postMessage(command);
  }
  function request(
    command: Extract<PreviewCommand, { type: 'prepare' | 'rewrite' }>,
  ) {
    return new Promise<Observation>((resolve, reject) => {
      signal.throwIfAborted();
      const id = ++sequence;
      const timeout = window.setTimeout(
        () => pending.get(id)?.(new Error('The preview did not respond.')),
        24000,
      );
      pending.set(id, (reply) => {
        window.clearTimeout(timeout);
        pending.delete(id);
        if (reply instanceof Error) reject(reply);
        else resolve(reply);
      });
      send({ ...command, request: id });
    });
  }
  port.onmessage = ({ data }: MessageEvent<PreviewReply>) => {
    if (data.type === 'select' || data.type === 'zoom') onEvent(data);
    else
      pending.get(data.request)?.(
        data.type === 'error' ? new Error(data.message) : data.observation,
      );
  };
  signal.addEventListener(
    'abort',
    () => {
      port.close();
      for (const settle of pending.values())
        settle(new Error('The preview was closed.'));
    },
    { once: true },
  );
  return {
    prepare: (
      scene: Scene,
      index: SceneIndex,
      wording: Record<string, string>,
    ) => request({ type: 'prepare', scene, index, wording }),
    rewrite: (wording: Record<string, string>) =>
      request({ type: 'rewrite', wording }),
    markReview: (statuses?: ReadonlyMap<string, ReviewStatus>) =>
      send({ type: 'mark', statuses }),
    highlight: (id?: string) => send({ type: 'highlight', id }),
    setInspecting: (enabled: boolean) => send({ type: 'inspect', enabled }),
    showConfirmation: () => send({ type: 'confirmation' }),
  };
}

export type PreviewConnection = ReturnType<typeof connect>;

export async function loadScene(
  iframe: HTMLIFrameElement,
  scene: Scene,
  locale: Locale,
  wording: Record<string, string>,
  index: SceneIndex,
  signal: AbortSignal,
  generation: number,
  onEvent: (event: PreviewEvent) => void,
) {
  const run = `${generation}-${crypto.randomUUID()}`;
  const ready = AbortSignal.any([signal, AbortSignal.timeout(24000)]);
  const { child, origin } = await new Promise<{
    child: Window;
    origin: string;
  }>((resolve, reject) => {
    ready.throwIfAborted();
    const listeners = new AbortController();
    ready.addEventListener(
      'abort',
      () => {
        listeners.abort();
        reject(new Error('The preview did not finish loading.'));
      },
      { once: true, signal: listeners.signal },
    );
    window.addEventListener(
      'message',
      (event: MessageEvent) => {
        const child = iframe.contentWindow;
        if (
          !child ||
          event.source !== child ||
          event.data?.type !== previewReady ||
          event.data.run !== run
        )
          return;
        listeners.abort();
        resolve({ child, origin: event.origin });
      },
      { signal: listeners.signal },
    );
    iframe.src = `/iframe.html?${new URLSearchParams({
      id: scene.story,
      viewMode: 'story',
      locale,
      run,
    })}`;
  });
  signal.throwIfAborted();
  const channel = new MessageChannel();
  const api = connect(channel.port1, signal, onEvent);
  child.postMessage(
    { type: previewConnect, run },
    origin === 'null' ? '*' : origin,
    [channel.port2],
  );
  return { api, observed: await api.prepare(scene, index, wording) };
}
