import type { Preview } from '@storybook/react';
import { NextIntlClientProvider } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { fontVariables } from '@/app/fonts';
import en from '@/locales/en.json';
import ja from '@/locales/ja.json';
import { servePreview } from '../frame-messages';
import { createPreviewBridge, type PreviewWindow } from '../preview';
import type { Locale } from '../review-state';
import { relocalize } from '../tags';
import '@/app/globals.css';
import '../reviewer.css';

function Fixture({
  children,
  locale,
}: {
  children: ReactNode;
  locale: Locale;
}) {
  const [messages, setMessages] = useState(locale === 'ja' ? ja : en);
  useEffect(() => {
    const view = window as PreviewWindow;
    const bridge = createPreviewBridge((wording) =>
      flushSync(() => setMessages(relocalize(locale, wording))),
    );
    view.localeReview = bridge;
    const disconnect = servePreview(bridge);
    return () => {
      disconnect?.();
      bridge.dispose();
      delete view.localeReview;
    };
  }, [locale]);

  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <div className={fontVariables} lang={locale}>
        <style>
          {'.ToastTimer--running { animation-play-state: paused !important; }'}
        </style>
        {children}
      </div>
    </NextIntlClientProvider>
  );
}

const preview: Preview = {
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story, { id, args }) => {
      if (id === 'dev-locale-review--reviewer') return <Story />;
      const locale =
        new URLSearchParams(window.location.search).get('locale') === 'ja'
          ? 'ja'
          : 'en';
      const storyArgs = Object.hasOwn(args, 'locale')
        ? { ...args, locale }
        : args;
      return (
        <Fixture locale={locale}>
          <Story args={storyArgs} />
        </Fixture>
      );
    },
  ],
};

export default preview;
