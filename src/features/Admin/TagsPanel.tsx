'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { copyText } from '@/lib/clipboard';
import {
  type Curation,
  type CurationError,
  type Declined,
  noneDeclined,
  withoutDeclined,
} from '@/lib/tagCuration';
import { ActionError, modButton, Spinner } from './ModerationParts';
import { TagsReview } from './TagsReview';
import { isReauthError } from './useModeration';

type Problem =
  | CurationError
  | { code: 'format'; message?: string }
  | { code: 'snapshot' };

type Check = { problems: Problem[]; summary?: Summary; result?: Curation };

type Summary = {
  defaults: number;
  aliases: number;
  merges: number;
  renames: number;
};

type Step = 'export' | 'check' | 'save';

const summarize = (result: {
  groups: { kind: string; tags: string[] }[];
  renames?: unknown[];
}): Summary => ({
  defaults: result.groups.filter(({ kind }) => kind === 'default').length,
  aliases: result.groups
    .filter(({ kind }) => kind === 'alias')
    .reduce((total, { tags }) => total + tags.length, 0),
  merges: result.groups.filter(({ kind }) => kind === 'merge').length,
  renames: result.renames?.length ?? 0,
});

const post = async (url: string, body?: unknown) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401) throw new Error('reauth');
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
};

const messageKey = (problem: Problem) =>
  `tagError${problem.code[0].toUpperCase()}${problem.code.slice(1)}` as const;

export const TagsPanel = ({ mobile = false }: { mobile?: boolean }) => {
  const t = useTranslations('Admin');
  const [exported, setExported] = useState<{ text: string; count: number }>();
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState('');
  const [check, setCheck] = useState<Check>();
  const [declined, setDeclined] = useState<Declined>(noneDeclined);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<Step>();
  const [failed, setFailed] = useState<'failed' | 'reauth'>();

  const run = async (step: Step, action: () => Promise<void>) => {
    setBusy(step);
    setFailed(undefined);
    try {
      await action();
    } catch (error) {
      setFailed(isReauthError(error) ? 'reauth' : 'failed');
    } finally {
      setBusy(undefined);
    }
  };

  const exportTags = () =>
    run('export', async () => {
      const { status, data } = await post('/api/admin/tags/export');
      if (status !== 200) throw new Error('export');
      setExported({
        text: JSON.stringify(data, null, 2),
        count: data.tags.length,
      });
      setCopied(false);
    });

  const parse = () => {
    try {
      return JSON.parse(pasted);
    } catch {
      return undefined;
    }
  };

  const submit = (step: 'check' | 'save') =>
    run(step, async () => {
      const result = parse();
      if (!result) {
        setCheck({
          problems: [{ code: 'format', message: t('tagsInvalidJson') }],
        });
        return;
      }
      const { status, data } = await post(
        `/api/admin/tags/${step === 'check' ? 'validate' : 'save'}`,
        step === 'save' && check?.result
          ? withoutDeclined(check.result, declined)
          : result,
      );
      if (status !== 200 && !data?.errors) throw new Error(step);
      const problems: Problem[] = data.errors ?? [];
      setCheck({
        problems,
        summary: problems.length ? undefined : summarize(result),
        result:
          problems.length || !(result.groups.length || result.renames?.length)
            ? undefined
            : {
                ...result,
                categories: result.categories ?? [],
                renames: result.renames ?? [],
              },
      });
      setSaved(step === 'save' && status === 200);
    });

  return (
    <section
      aria-label={t('tagsTitle')}
      className={`flex flex-col gap-5 bg-background-dark ${mobile ? 'mx-4 rounded-3xl p-[18px]' : 'max-w-[860px] rounded-3xl p-6 shadow-xl'}`}
    >
      <h2 className="font-bold text-foreground text-lg">{t('tagsTitle')}</h2>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={exportTags}
            className={modButton('primary')}
          >
            {busy === 'export' ? <Spinner /> : null}
            {t('tagsExport')}
          </button>
          {exported ? (
            <>
              <span className="text-[13px] text-soft">
                {t('tagsExported', { count: exported.count })}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await copyText(exported.text);
                  setCopied(true);
                }}
                className={modButton()}
              >
                {copied ? t('tagsCopied') : t('tagsCopy')}
              </button>
            </>
          ) : null}
        </div>
        {exported ? (
          <>
            <p className="text-[12.5px] text-subtle leading-normal">
              {t('tagsExportHint')}
            </p>
            <textarea
              readOnly
              aria-label={t('tagsExport')}
              value={exported.text}
              rows={8}
              className="w-full resize-y rounded-2xl border border-white/[0.07] bg-background-darker p-3.5 font-mono text-[12px] text-soft outline-none"
            />
          </>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5">
        <label
          htmlFor="tags-result"
          className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]"
        >
          {t('tagsPaste')}
        </label>
        <textarea
          id="tags-result"
          value={pasted}
          rows={8}
          disabled={Boolean(busy)}
          placeholder={t('tagsPastePlaceholder')}
          onChange={(event) => {
            setPasted(event.target.value);
            setCheck(undefined);
            setDeclined(noneDeclined);
            setSaved(false);
          }}
          className="w-full resize-y rounded-2xl border border-white/[0.07] bg-background-darker p-3.5 font-mono text-[12px] text-foreground outline-none placeholder:text-subtle focus:border-white/[0.14]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(busy) || !pasted.trim()}
            onClick={() => submit('check')}
            className={modButton()}
          >
            {busy === 'check' ? <Spinner /> : null}
            {t('tagsCheck')}
          </button>
          <button
            type="button"
            disabled={Boolean(busy) || !check?.summary || saved}
            onClick={() => submit('save')}
            className={modButton('primary')}
          >
            {busy === 'save' ? <Spinner /> : null}
            {t('tagsSave')}
          </button>
        </div>
      </div>

      {check?.problems.length ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-lg border border-red-800 bg-[rgba(69,10,10,0.5)] p-3 text-[13px] text-red-400"
        >
          <p className="font-semibold">
            {t('tagsErrors', { count: check.problems.length })}
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {check.problems.map((problem, index) => (
              <li key={`${problem.code}-${index}`}>
                {t(messageKey(problem), {
                  tag: 'tag' in problem ? problem.tag : '',
                  id: 'id' in problem ? problem.id : '',
                  message: 'message' in problem ? (problem.message ?? '') : '',
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {check?.summary ? (
        <output className="text-[13px] text-soft">
          {saved
            ? t('tagsSaved')
            : t('tagsValid', {
                ...(check.result
                  ? summarize(withoutDeclined(check.result, declined))
                  : check.summary),
                declined:
                  declined.groups.size +
                  declined.tags.size +
                  declined.renames.size,
              })}
        </output>
      ) : null}

      {check?.result ? (
        <TagsReview
          key={pasted}
          result={check.result}
          mobile={mobile}
          declined={declined}
          onChange={setDeclined}
        />
      ) : null}

      {failed ? (
        <ActionError mobile={mobile} reauth={failed === 'reauth'} />
      ) : null}
    </section>
  );
};
