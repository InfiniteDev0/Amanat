'use client';

import { accountKind, type CurrencyCode, exchangeRowProfit, exchangeShillings, type ExchangeSide, fromMinor, midRate, parseAmount, toMinor } from '@sarrif/core';
import { gooeyToast } from 'goey-toast';
import { List, ListInput, ListItem, Segmented, SegmentedButton } from 'konsta/react';
import { ArrowLeftRightIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';

import { AdminButton, Modal } from '@/components/barista-modal';
import { IOS_GROUP, IOS_SEGMENTED, IosSheet } from '@/components/mobile/ios-sheet';
import { MoneyInput } from '@/components/money-input';
import { useAccounts } from '@/features/accounts/queries';
import { Field, inputClass, PickSelect } from '@/features/calculator/fields';
import { useCreateDeal } from '@/features/deals/queries';
import { useShortMoney } from '@/features/profit/money-text';
import { useSetRates } from '@/features/rates/queries';
import { useMyWorkspaces } from '@/features/workspaces/queries';
import { CAN_SAVE_EXCHANGE } from '@/lib/api';
import { formErrorKey, useMessage } from '@/lib/api/errors';
import { usePhone } from '@/lib/use-phone';
import { cn } from '@/lib/utils';

import { useDaySummary } from './queries';

/** A box that went wrong, once Save is pressed: a red ring. */
const INPUT_ERROR = 'ring-2 ring-red-500/50 focus-visible:ring-red-500/50';
/** A rate as typed: digits and one point, up to six places. */
const plainRate = (typed: string) => {
  const cleaned = typed.replace(/[^\d.]/g, '');
  const at = cleaned.indexOf('.');
  return at === -1 ? cleaned : `${cleaned.slice(0, at)}.${cleaned.slice(at + 1).replace(/\./g, '').slice(0, 6)}`;
};
const sign = (currency: CurrencyCode) => (currency === 'USD' ? '$' : 'KSh');

/**
 * Exchange, kept simple, in Barista's dialog: the shop at the top (its
 * chevron picks another); then From, what the customer hands over, and To,
 * what they get, with ⇄ to turn it round (dollars to shillings, or
 * shillings to dollars); and beside them the rate, today's to start, which
 * can be changed. Under them, the profit: our rate against today's rate.
 */
export function ExchangeDialog({ open, onClose, shopId: startShop }: { open: boolean; onClose: () => void; shopId: string }) {
  const t = useTranslations('exchangeDialog');
  const money = useShortMoney();
  const message = useMessage();
  const shops = useMyWorkspaces().data ?? [];
  // On a phone: iOS's own sheet and grouped list (Konsta UI), below.
  const phone = usePhone();
  const [shopId, setShopId] = useState(startShop);
  const summary = useDaySummary(shopId).data;
  const accounts = (useAccounts(shopId).data ?? []).filter((a) => !a.archived);
  const create = useCreateDeal(shopId);
  const setRates = useSetRates(shopId);
  // bought: the customer brings dollars, takes shillings. sold: brings shillings, takes dollars.
  const [side, setSide] = useState<ExchangeSide>('bought');
  const [fromText, setFromText] = useState('');
  const [rateText, setRateText] = useState<string | null>(null);
  // Today's rate, when the shop hasn't set it yet: asked for here, saved before the exchange.
  const [boardText, setBoardText] = useState('');
  const [tried, setTried] = useState(false);

  // Today's rate (KSh for 1 $), as the shop set it.
  const pair = summary?.board.rates.KES;
  const setToday = pair ? midRate(pair).toString() : null;
  // Not set yet (and the shop is loaded): the form asks for it, and profit counts against what's typed.
  const needsRate = Boolean(summary) && !setToday;
  const boardOk = /^\d+(\.\d{1,6})?$/.test(boardText) && Number(boardText) > 0;
  const today = setToday ?? (needsRate && boardOk ? boardText : null);
  const rate = rateText ?? today ?? '';
  const rateOk = /^\d+(\.\d{1,6})?$/.test(rate) && Number(rate) > 0;

  // Each time it opens: the shop it was opened on, dollars to shillings, today's rate.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setShopId(startShop);
      setSide('bought');
      setFromText('');
      setRateText(null);
      setBoardText('');
      setTried(false);
    }
  }

  const fromCurrency: CurrencyCode = side === 'bought' ? 'USD' : 'KES';
  const toCurrency: CurrencyCode = side === 'bought' ? 'KES' : 'USD';
  const fromAmount = fromText.trim() ? parseAmount(fromText, fromCurrency) : null;
  // The dollars that change hands, and what the other side comes to at our rate.
  const dollars = !fromAmount || !rateOk ? null : side === 'bought' ? fromAmount : toMinor(fromMinor(fromAmount, 'KES').div(rate), 'USD');
  const toAmount = dollars === null ? null : side === 'bought' ? exchangeShillings(dollars, rate) : dollars;
  const profit = dollars !== null && rateOk ? exchangeRowProfit(side, dollars, rate, today) : null;
  const usdAccount = accounts.find((a) => accountKind(a) === 'cash_usd') ?? accounts.find((a) => a.currency === 'USD');
  const kesAccount = accounts.find((a) => accountKind(a) === 'cash_kes') ?? accounts.find((a) => a.currency === 'KES');
  const errors = {
    from: fromAmount && fromAmount > 0 ? null : t('fromRequired'),
    rate: rateOk ? null : t('rateRequired'),
    board: !needsRate || boardOk ? null : t('boardRequired'),
  };
  const shown = (key: keyof typeof errors) => (tried ? errors[key] : null);
  const dirty = Boolean(fromText.trim()) || rateText !== null || Boolean(boardText);
  const busy = create.isPending || setRates.isPending;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    setTried(true);
    if (errors.from || errors.rate || errors.board || dollars === null || !usdAccount || !kesAccount || !summary) return;
    // No rate today: today's rate first (the whole shop's, as Set rates saves it), then the exchange.
    const ready = needsRate ? setRates.mutateAsync({ date: summary.date, rates: [{ currency: 'KES', buy: boardText, sell: boardText }] }) : Promise.resolve();
    ready.then(() => create.mutateAsync({ type: 'exchange', side, amount: dollars, rate, usdAccountId: usdAccount.id, kesAccountId: kesAccount.id, customer: null, note: null })).then(
      () => {
        gooeyToast.success(t('saved'));
        onClose();
      },
      (error) => gooeyToast.error(t('couldNotSave'), { description: message(formErrorKey(error)) }),
    );
  };

  const profitClass = cn('font-semibold tabular-nums', profit && profit.amount > 0 && 'text-emerald-600 dark:text-emerald-400', profit && profit.amount < 0 && 'text-red-600 dark:text-red-400');

  // A phone: the same form as iOS draws it. Cancel · Exchange · Save at the top;
  // which way round as a segmented control; then one grouped list (the shop,
  // what the customer hands over, the rate, what they get) and the profit
  // in a group of its own, today's rate under it.
  if (phone) {
    return (
      <IosSheet open={open} onClose={onClose} title={t('title')} cancelLabel={t('cancel')} saveLabel={busy ? t('saving') : t('saveShort')} onSave={() => submit()} saving={busy || !CAN_SAVE_EXCHANGE}>
        <div dir="ltr" className="px-4 pt-3">
          <Segmented strong rounded colors={IOS_SEGMENTED}>
            {(['bought', 'sold'] as const).map((way) => (
              <SegmentedButton
                key={way}
                active={side === way}
                onClick={() => {
                  if (side === way) return;
                  setSide(way);
                  setFromText('');
                }}
              >
                {way === 'bought' ? `${sign('USD')} → ${sign('KES')}` : `${sign('KES')} → ${sign('USD')}`}
              </SegmentedButton>
            ))}
          </Segmented>
        </div>
        {needsRate ? (
          <List strong inset colors={IOS_GROUP} className="ios:my-5">
            <ListInput
              label={t('boardRate')}
              type="text"
              inputMode="decimal"
              placeholder={t('ratePlaceholder')}
              value={boardText}
              onChange={(event: { target: { value: string } }) => setBoardText(plainRate(event.target.value))}
              info={t('boardHint')}
              error={shown('board')}
              inputClassName="tabular-nums"
            />
          </List>
        ) : null}
        <List strong inset colors={IOS_GROUP} className="ios:my-5">
          {shops.length > 1 ? (
            <ListInput
              label={t('shop')}
              type="select"
              dropdown
              value={shopId}
              onChange={(event: { target: { value: string } }) => {
                setShopId(event.target.value);
                setRateText(null);
              }}
            >
              {shops.map(({ workspace: shop }) => (
                <option key={shop.id} value={shop.id}>
                  {shop.isMain ? `${shop.name} · ${t('main')}` : shop.name}
                </option>
              ))}
            </ListInput>
          ) : null}
          <ListInput
            label={t('from', { currency: sign(fromCurrency) })}
            type="text"
            inputMode="decimal"
            placeholder="0"
            value={fromText}
            onChange={(event: { target: { value: string } }) => setFromText(event.target.value)}
            error={shown('from')}
            inputClassName="tabular-nums"
          />
          <ListInput
            label={t('rate')}
            type="text"
            inputMode="decimal"
            placeholder={t('ratePlaceholder')}
            value={rate}
            onChange={(event: { target: { value: string } }) => setRateText(plainRate(event.target.value))}
            error={shown('rate')}
            inputClassName="tabular-nums"
          />
          <ListItem title={t('to', { currency: sign(toCurrency) })} after={<span dir="ltr" className="tabular-nums">{toAmount === null ? '—' : money({ amount: toAmount, currency: toCurrency })}</span>} />
        </List>
        <List strong inset colors={IOS_GROUP} className="ios:my-5">
          <ListItem title={t('profit')} after={<span dir="ltr" className={profitClass}>{profit ? money(profit, true) : '—'}</span>} footer={today ? t('todayRate', { rate: today }) : t('noTodayRate')} />
        </List>
        {CAN_SAVE_EXCHANGE ? null : <p className="text-muted-foreground px-8 pb-6 text-sm">{t('soon')}</p>}
      </IosSheet>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('description')}
      dirty={dirty}
      footer={
        <>
          <AdminButton variant="ghost" onClick={onClose}>
            {t('cancel')}
          </AdminButton>
          <AdminButton variant="primary" disabled={busy || !CAN_SAVE_EXCHANGE} onClick={() => submit()}>
            {busy ? t('saving') : t('save')}
          </AdminButton>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {/* The shop, at the top, with its chevron. */}
        <PickSelect
          id="exchange-shop"
          value={shopId}
          onChange={(next) => {
            setShopId(next);
            setRateText(null);
          }}
          placeholder={t('shop')}
          options={shops.map(({ workspace: shop }) => ({ value: shop.id, label: shop.name, badge: shop.isMain ? t('main') : undefined, detail: shop.location || undefined }))}
        />

        {/* No rate today: asked for here, saved with the exchange. */}
        {needsRate ? (
          <Field label={t('boardRate')} htmlFor="exchange-board" error={shown('board')}>
            <input
              id="exchange-board"
              inputMode="decimal"
              dir="ltr"
              value={boardText}
              onChange={(e) => setBoardText(plainRate(e.target.value))}
              placeholder={t('ratePlaceholder')}
              className={cn(inputClass, 'tabular-nums', shown('board') && INPUT_ERROR)}
            />
            <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">{t('boardHint')}</p>
          </Field>
        ) : null}

        {/* From ⇄ To, and the rate beside them. */}
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_8.5rem]">
          <Field label={t('from', { currency: sign(fromCurrency) })} htmlFor="exchange-from" error={shown('from')}>
            <MoneyInput id="exchange-from" autoFocus placeholder="0" value={fromText} onChange={setFromText} className={cn(inputClass, 'tabular-nums', shown('from') && INPUT_ERROR)} />
          </Field>
          <button
            type="button"
            onClick={() => {
              setSide(side === 'bought' ? 'sold' : 'bought');
              setFromText('');
            }}
            aria-label={t('swap')}
            title={t('swap')}
            className="bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/70 mb-0.5 flex size-10 items-center justify-center self-end rounded-xl transition-colors max-sm:hidden"
          >
            <ArrowLeftRightIcon className="size-4 rtl:-scale-x-100" />
          </button>
          <Field label={t('to', { currency: sign(toCurrency) })} htmlFor="exchange-to">
            <input id="exchange-to" readOnly dir="ltr" tabIndex={-1} value={toAmount === null ? '' : money({ amount: toAmount, currency: toCurrency })} placeholder="0" className={cn(inputClass, 'tabular-nums opacity-80')} />
          </Field>
          <Field label={t('rate')} htmlFor="exchange-rate" error={shown('rate')}>
            <input
              id="exchange-rate"
              inputMode="decimal"
              dir="ltr"
              value={rate}
              onChange={(e) => setRateText(plainRate(e.target.value))}
              placeholder={t('ratePlaceholder')}
              className={cn(inputClass, 'tabular-nums', shown('rate') && INPUT_ERROR)}
            />
          </Field>
        </div>
        <button
          type="button"
          onClick={() => {
            setSide(side === 'bought' ? 'sold' : 'bought');
            setFromText('');
          }}
          className="text-muted-foreground hover:text-foreground -mt-2 flex items-center gap-1.5 text-[0.8125rem] sm:hidden"
        >
          <ArrowLeftRightIcon className="size-3.5" />
          {t('swap')}
        </button>

        {/* The profit: our rate against today's. */}
        <div className="bg-muted ring-border flex flex-wrap items-baseline justify-between gap-2 rounded-lg px-3.5 py-3 ring-1">
          <span className="text-muted-foreground text-[0.8125rem]">{today ? t('todayRate', { rate: today }) : t('noTodayRate')}</span>
          <span className="text-[0.875rem]">
            <span className="text-muted-foreground me-1.5">{t('profit')}</span>
            <span
              dir="ltr"
              className={cn(
                'font-semibold tabular-nums',
                profit && profit.amount > 0 && 'text-emerald-600 dark:text-emerald-400',
                profit && profit.amount < 0 && 'text-red-600 dark:text-red-400',
              )}
            >
              {profit ? money(profit, true) : '—'}
            </span>
          </span>
        </div>

        {CAN_SAVE_EXCHANGE ? null : <p className="text-muted-foreground text-[0.8125rem]">{t('soon')}</p>}
      </form>
    </Modal>
  );
}
