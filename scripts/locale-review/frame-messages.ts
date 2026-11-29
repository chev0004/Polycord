import type { Scene, SceneIndex } from './placements';
import type { PreviewBridge, ReviewStatus } from './preview';
import type { Observation, Occurrence } from './review-state';

export type PreviewEvent =
  | {
      type: 'select';
      opener?: Occurrence;
      occurrence?: Occurrence;
      double: boolean;
    }
  | { type: 'zoom'; x: number; y: number; delta: number };

type PreviewAction =
  | {
      type: 'prepare';
      scene: Scene;
      index: SceneIndex;
      wording: Record<string, string>;
    }
  | { type: 'rewrite'; wording: Record<string, string> }
  | { type: 'mark'; statuses?: ReadonlyMap<string, ReviewStatus> }
  | { type: 'highlight'; id?: string }
  | { type: 'inspect'; enabled: boolean }
  | { type: 'confirmation' };

export type PreviewCommand = PreviewAction & { request?: number };
export type PreviewReply =
  | PreviewEvent
  | { type: 'observation'; request: number; observation: Observation }
  | { type: 'error'; request: number; message: string };

export const previewReady = 'polycord-locale-preview-ready';
export const previewConnect = 'polycord-locale-preview-connect';

export function servePreview(bridge: PreviewBridge) {
  const run = new URLSearchParams(window.location.search).get('run');
  if (!run || window.parent === window) return;

  const controller = new AbortController();
  let port: MessagePort | undefined;
  let observation: Observation | undefined;
  let selected: { scene: Scene; index: SceneIndex } | undefined;
  let inspecting = true;

  function reply(message: PreviewReply) {
    port?.postMessage(message);
  }

  async function perform(command: PreviewCommand) {
    try {
      switch (command.type) {
        case 'prepare':
          selected = { scene: command.scene, index: command.index };
          bridge.rewrite(command.wording);
          await bridge.prepare(command.scene, true, command.index);
          await new Promise((resolve) =>
            setTimeout(resolve, command.scene.open?.length ? 450 : 150),
          );
          break;
        case 'rewrite':
          bridge.rewrite(command.wording);
          break;
        case 'mark':
          bridge.markReview(command.statuses);
          return;
        case 'highlight':
          bridge.highlight(command.id);
          return;
        case 'inspect':
          inspecting = command.enabled;
          return;
        case 'confirmation':
          bridge.showConfirmation();
          return;
      }

      if (selected && command.request !== undefined) {
        observation = bridge.inspect(selected.scene, selected.index);
        reply({ type: 'observation', request: command.request, observation });
      }
    } catch (error) {
      if (command.request !== undefined)
        reply({
          type: 'error',
          request: command.request,
          message: error instanceof Error ? error.message : String(error),
        });
    }
  }

  function select(event: MouseEvent) {
    if (!inspecting || !observation || !(event.target instanceof Element))
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const double = event.type === 'dblclick';
    const control = event.target.closest('button, a, [role="button"]');
    const opener = control
      ? bridge.occurrenceAt(control, observation)
      : undefined;
    const occurrence = bridge.occurrenceAt(event.target, observation);
    if (double && occurrence?.surface === 'Text')
      document.getSelection()?.removeAllRanges();
    reply({ type: 'select', opener, occurrence, double });
  }

  const { signal } = controller;
  window.addEventListener(
    'message',
    (event: MessageEvent) => {
      if (
        event.source !== window.parent ||
        event.data?.type !== previewConnect ||
        event.data.run !== run ||
        port ||
        !event.ports[0]
      )
        return;
      port = event.ports[0];
      port.onmessage = ({ data }: MessageEvent<PreviewCommand>) =>
        void perform(data);
    },
    { signal },
  );
  document.addEventListener('click', select, { capture: true, signal });
  document.addEventListener('dblclick', select, { capture: true, signal });
  window.addEventListener(
    'wheel',
    (event) => {
      if (!port || !event.ctrlKey) return;
      event.preventDefault();
      reply({
        type: 'zoom',
        x: event.clientX,
        y: event.clientY,
        delta: event.deltaY,
      });
    },
    { passive: false, signal },
  );
  window.parent.postMessage({ type: previewReady, run }, '*');

  return () => {
    controller.abort();
    port?.close();
  };
}
