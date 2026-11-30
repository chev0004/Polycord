'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { MdWorkspacePremium } from 'react-icons/md';
import { DatePicker, dayKey } from '@/components/DatePicker';
import { NumberStepper } from '@/components/Form';
import {
  GRANT_MAX,
  GRANT_UNITS,
  type GrantUnit,
  grantExpiry,
  isValidGrant,
  isValidPurchaseDay,
  purchaseExpiry,
} from '@/lib/premiumGrant';
import {
  ActionError,
  durationTile,
  hasGrant,
  modButton,
  Spinner,
  SuspendEnds,
  useModFormat,
} from './ModerationParts';
import type { ModUser } from './types';
import { isReauthError, type ModerationStore } from './useModeration';

const usePremiumChange = <Kind extends string>(onDone?: () => void) => {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState<'failed' | 'reauth' | null>(null);

  const run = async (kind: Kind, change: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await change();
      onDone?.();
    } catch (caught) {
      setError(isReauthError(caught) ? 'reauth' : 'failed');
    } finally {
      setBusy(null);
    }
  };

  return { busy, error, clearError: () => setError(null), run };
};

export const useGrant = (
  store: ModerationStore,
  user: ModUser,
  onDone?: () => void,
) => {
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<GrantUnit>('months');
  const { busy, error, clearError, run } = usePremiumChange<'grant' | 'revoke'>(
    onDone,
  );
  const { grantedUntil } = user.premium;
  const granted = hasGrant(user);
  const valid = isValidGrant(Number(amount), unit);
  const until = valid
    ? grantExpiry(
        granted && grantedUntil ? new Date(grantedUntil) : new Date(),
        Number(amount),
        unit,
      )
    : null;

  return {
    amount,
    setAmount,
    unit,
    setUnit,
    busy,
    error,
    clearError,
    granted,
    valid,
    until,
    grant: () =>
      run('grant', () => store.grantPremium(user.id, Number(amount), unit)),
    revoke: () => run('revoke', () => store.revokePremium(user.id)),
  };
};

export const GrantFields = ({
  grant,
  mobile = false,
}: {
  grant: ReturnType<typeof useGrant>;
  mobile?: boolean;
}) => {
  const t = useTranslations('Admin');
  const { amount, unit, valid, until, granted } = grant;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-medium text-[13px] text-soft">
        {t(granted ? 'premiumExtendBy' : 'premiumDuration')}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <NumberStepper
          value={amount}
          onChange={grant.setAmount}
          min={1}
          max={GRANT_MAX[unit]}
          size={mobile ? 'lg' : 'md'}
          label={t('premiumAmount')}
          decrementLabel={t('decrease')}
          incrementLabel={t('increase')}
          error={!valid}
          className="w-36"
        />
        {GRANT_UNITS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={unit === value}
            onClick={() => grant.setUnit(value)}
            className={`${durationTile(unit === value)} flex-1 px-3 ${mobile ? 'h-11' : ''}`}
          >
            {t(`unit_${value}`)}
          </button>
        ))}
      </div>
      {until ? (
        <span className="text-[12.5px] text-muted">
          <SuspendEnds until={until} />
        </span>
      ) : (
        <span className="text-[12.5px] text-red-500">
          {t('premiumAmountInvalid', { max: GRANT_MAX[unit] })}
        </span>
      )}
      {grant.error ? (
        <ActionError mobile={mobile} reauth={grant.error === 'reauth'} />
      ) : null}
    </div>
  );
};

export const usePurchase = (
  store: ModerationStore,
  user: ModUser,
  onDone?: () => void,
) => {
  const [today] = useState(() => new Date());
  const [day, setDay] = useState(today);
  const { busy, error, clearError, run } = usePremiumChange<'purchase'>(onDone);
  const purchasedOn = dayKey(day);

  return {
    today,
    day,
    setDay,
    busy,
    error,
    clearError,
    until: isValidPurchaseDay(purchasedOn) ? purchaseExpiry(purchasedOn) : null,
    add: () => run('purchase', () => store.addPurchase(user.id, purchasedOn)),
  };
};

export const PurchaseFields = ({
  purchase,
  mobile = false,
}: {
  purchase: ReturnType<typeof usePurchase>;
  mobile?: boolean;
}) => {
  const t = useTranslations('Admin');
  const { date } = useModFormat();
  const { until } = purchase;
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="font-medium text-[13px] text-soft">
        {t('purchaseDate')}
      </span>
      <DatePicker
        value={purchase.day}
        onChange={purchase.setDay}
        today={purchase.today}
        label={t('purchaseDate')}
      />
      <span
        className={`text-[12.5px] ${until ? 'text-muted' : 'text-red-500'}`}
      >
        {until
          ? t('purchaseUntil', { date: date(until.toISOString()) })
          : t('purchaseEnded')}
      </span>
      {purchase.error ? (
        <ActionError mobile={mobile} reauth={purchase.error === 'reauth'} />
      ) : null}
    </div>
  );
};

export const PremiumPanel = ({
  store,
  user,
}: {
  store: ModerationStore;
  user: ModUser;
}) => {
  const t = useTranslations('Admin');
  const { date, time } = useModFormat();
  const grant = useGrant(store, user);
  const purchase = usePurchase(store, user);
  const {
    grantedUntil,
    configured,
    discord,
    discordPaidUntil,
    discordApp,
    discordAppUntil,
  } = user.premium;
  const { granted, busy } = grant;
  const otherSources = [
    ...(discord
      ? [
          discordPaidUntil
            ? t('premiumDiscordUntil', { date: date(discordPaidUntil) })
            : t('premiumDiscord'),
        ]
      : []),
    ...(discordApp
      ? [
          discordAppUntil
            ? t('premiumDiscordAppUntil', { date: date(discordAppUntil) })
            : t('premiumDiscordApp'),
        ]
      : []),
    ...(configured ? [t('premiumConfigured')] : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-3 rounded-[14px] bg-background-darker px-3.5 py-3"
      >
        <MdWorkspacePremium
          size={20}
          aria-hidden
          className={granted ? 'text-discord-yellow' : 'text-subtle'}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-soft">
          <span>
            {granted && grantedUntil
              ? t.rich('premiumGrantActive', {
                  date: date(grantedUntil),
                  time: time(new Date(grantedUntil)),
                  b: (chunks) => (
                    <b className="font-semibold text-foreground">{chunks}</b>
                  ),
                })
              : t('premiumNoGrant')}
          </span>
          {otherSources.map((source) => (
            <span key={source} className="text-muted text-xs">
              {source}
            </span>
          ))}
          {granted && otherSources.length ? (
            <span className="text-discord-yellow-light text-xs">
              {t('premiumStaysActive')}
            </span>
          ) : null}
        </div>
        {granted ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={grant.revoke}
            className={`${modButton('danger')} justify-center`}
          >
            {busy === 'revoke' ? <Spinner /> : null}
            {t('revokePremium')}
          </button>
        ) : null}
      </div>
      <GrantFields grant={grant} />
      <button
        type="button"
        disabled={!grant.valid || busy !== null}
        onClick={grant.grant}
        className={`${modButton('primary')} justify-center self-start`}
      >
        {busy === 'grant' ? <Spinner /> : null}
        {t(granted ? 'replacePremium' : 'grantPremium')}
      </button>
      <div className="flex flex-col gap-3 border-line border-t pt-3">
        <PurchaseFields purchase={purchase} />
        <button
          type="button"
          disabled={!purchase.until || purchase.busy !== null}
          onClick={purchase.add}
          className={`${modButton()} justify-center self-start`}
        >
          {purchase.busy ? <Spinner /> : null}
          {t('addPurchase')}
        </button>
      </div>
    </div>
  );
};
