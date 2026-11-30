'use client';

import { addDays, dealSection } from '@sarrif/core';
import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, FileDownIcon, SheetIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { DateWheel } from '@/components/date-wheel';
import { ShopBadge } from '@/components/shop-badge';
import { Button } from '@/components/ui/button';
import { useDealsOfShops } from '@/features/deals/queries';
import { useMyWorkspaces } from '@/features/workspaces/queries';
import { inScope, useShopScope } from '@/features/workspaces/shop-scope';
import { useShopDay } from '@/features/workspaces/shop-day';
import { useWorkspace } from '@/features/workspaces/workspace-context';
import { usePhone } from '@/lib/use-phone';
import { cn } from '@/lib/utils';

import { gooeyToast } from 'goey-toast';

import { ExchangeDialog } from '@/features/home/exchange-dialog';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

import { Amounts, addUp } from './amounts';
import { DealsCard, type ShopDealRow, useDealExport } from './deals-card';

// Profit, one day at a time, as Barista's Day plan: the day ("Sun Nov 22",
// the weekday blue when it's today; click it for the date wheel) with ‹ ›
// beside it, and across from it All | Exchange | Sallam; a line under them.
// All: Exchange on the left and Sallam on the right, a line between them that
// drags sideways (as VS Code's, a double-click puts it back in the middle);
// Exchange or Sallam: that one alone. It follows the shops ticked in the name
// menu: with more than one, a box per shop with its profit sits under the
// header, and each deal shows the shop it was done in.

type View = 'all' | 'exchange' | 'sallam';
const VIEWS: View[] = ['all', 'exchange', 'sallam'];

/** Where the line down the middle was left, kept in this browser. */
const SPLIT_KEY = 'amanat.profit-split';
function readSplit(): number {
  try {
    const saved = Number(window.localStorage.getItem(SPLIT_KEY));
    return saved >= 25 && saved <= 75 ? saved : 50;
  } catch {
    return 50;
  }
}

export function ProfitDay() {
  return (
    <Suspense fallback={null}>
      <Day />
    </Suspense>
  );
}

function Day() {
  const t = useTranslations('profit');
  const locale = useLocale();
  const { workspace } = useWorkspace();
  const { day, today, isToday, previous, next, setDay } = useShopDay();
  const shown = new Date(`${day}T12:00:00Z`);
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [view, setView] = useState<View>('all');
  // The ticked shops (the one in the address until the list is in).
  const mine = useMyWorkspaces().data;
  const scope = useShopScope();
  const shops = mine ? inScope(mine, scope).map((m) => ({ id: m.workspace.id, name: m.workspace.name })) : [{ id: workspace.id, name: workspace.name }];
  const many = shops.length > 1;
  const shopNames = many ? shops.map((shop) => shop.name).join(', ') : undefined;
  const loaded = useDealsOfShops(shops, isToday ? undefined : day);
  const deals = { data: loaded };
  const rows: ShopDealRow[] = loaded ?? [];
  const exchange = rows.filter((row) => dealSection(row.deal) === 'exchange');
  const sallam = rows.filter((row) => dealSection(row.deal) === 'sallam');

  // The line down the middle: dragged sideways, between a quarter and three quarters across.
  const box = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(() => (typeof window === 'undefined' ? 50 : readSplit()));
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    try {
      window.localStorage.setItem(SPLIT_KEY, String(split));
    } catch {
      // Private mode: not remembered.
    }
  }, [split]);
  const rtl = locale === 'ar';
  const startDrag = (event: ReactPointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    setDragging(true);
    const move = (e: PointerEvent) => {
      const share = ((e.clientX - rect.left) / rect.width) * 100;
      setSplit(Math.min(75, Math.max(25, rtl ? 100 - share : share)));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setDragging(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // Phones: the days side by side, swiped one a screen and snapping, as
  // Milo's Tasks (PhoneDays, below). The arrows scroll it too.
  const phone = usePhone();
  const pager = useRef<Pager | null>(null);
  // Computers (and Today): the new day slides in from the side it came from.
  // const swipe = useRef<{ x: number; y: number } | null>(null);
  const [slide, setSlide] = useState(0);
  const goPrevious = () => {
    if (phone && pager.current) return pager.current.go(-1);
    setSlide(-1);
    previous();
  };
  const goNext = () => {
    if (isToday) return;
    if (phone && pager.current) return pager.current.go(1);
    setSlide(1);
    next();
  };
  const goToday = () => {
    setSlide(1);
    setDay(today);
  };
  /* Swipe detected on lift: replaced by PhoneDays, whose day follows the finger.
  const onTouchStart = (event: ReactTouchEvent) => {
    const touch = event.touches[0];
    // Not from something that scrolls sideways itself (the shop boxes) or a field.
    const target = event.target as HTMLElement;
    swipe.current = touch && event.touches.length === 1 && !target.closest('input, textarea, [data-no-swipe]') ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: ReactTouchEvent) => {
    const start = swipe.current;
    const touch = event.changedTouches[0];
    swipe.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const forward = rtl ? dx > 0 : dx < 0;
    if (forward) goNext();
    else goPrevious();
  };
  */

  const [exchanging, setExchanging] = useState(false);
  const take = useDealExport(shopNames);
  const viewRows = view === 'exchange' ? exchange : view === 'sallam' ? sallam : rows;
  const viewTitle = view === 'exchange' ? t('exchange') : view === 'sallam' ? t('sallam') : t('title');
  const dayName = isToday ? t('card.today') : new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(shown);
  // Each side as Barista's class schedule: its pill, search and +, then its deals.
  const column = (title: string, list: typeof rows) => {
    const isExchange = title === t('exchange');
    return (
      <DealsCard
        title={title}
        scope={dayName}
        sub={isExchange ? t('card.exchangeSub', { day: dayName }) : t('card.sallamSub', { day: dayName })}
        rows={list}
        loading={!deals.data}
        addLabel={isExchange ? t('card.addExchange') : t('card.addSallam')}
        onAdd={() => (isExchange ? setExchanging(true) : gooeyToast.info(t('card.sallamSoon')))}
        empty={isExchange ? t('card.noExchange') : t('card.noSallam')}
        shops={shopNames}
      />
    );
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[96rem] flex-1 flex-col px-4 py-6 lg:overflow-hidden lg:px-6 lg:pb-0">
      {/* The day and its arrows; across from it All | Exchange | Sallam; a line under them. */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:border-neutral-800">
        <div className="flex items-center gap-2 max-sm:justify-between">
          {/* The date itself opens the wheel: pick any day. */}
          <button
            type="button"
            onClick={() => setWheelOpen(true)}
            title={t('day.pick')}
            className="hover:bg-foreground/5 focus-visible:ring-ring/30 -mx-1.5 rounded-lg px-1.5 text-start outline-none transition-colors focus-visible:ring-3"
          >
            <span className="block text-2xl font-semibold tracking-tight" aria-live="polite">
              {/* Today (blue) and Yesterday by name alone; any other day by its date, all grey. */}
              {isToday ? (
                <span className="text-blue-600 dark:text-blue-400">{t('toToday')}</span>
              ) : day === addDays(today, -1) ? (
                <span className="text-foreground">{t('yesterday')}</span>
              ) : (
                <>
                  <span className="text-muted-foreground">{new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(shown)}</span>{' '}
                  <span className="text-muted-foreground">{new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }), timeZone: 'UTC' }).format(shown)}</span>
                </>
              )}
            </span>
          </button>
          <div className="flex items-center gap-1">
            {/* Another day: the way back to today. */}
            {isToday ? null : (
              <button type="button" onClick={goToday} className="text-primary me-1 h-8 rounded-full bg-blue-500/12 px-3 text-sm font-semibold text-blue-600 transition-colors active:bg-blue-500/20 dark:text-blue-400">
                {t('toToday')}
              </button>
            )}
            {/* Phones: round and thumb-sized. */}
            <Button variant="ghost" size="icon-sm" aria-label={t('previousDay')} onClick={goPrevious} className="max-sm:bg-foreground/5 max-sm:size-9 max-sm:rounded-full">
              <ChevronLeftIcon className="rtl:rotate-180" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={t('nextDay')} onClick={goNext} disabled={isToday} className="max-sm:bg-foreground/5 max-sm:size-9 max-sm:rounded-full">
              <ChevronRightIcon className="rtl:rotate-180" />
            </Button>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
        {/* The day's profit to take away: what's showing (All, Exchange or Sallam), as a PDF or a CSV.
            Only when there's something to take: no deals, no button. */}
        {viewRows.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={!deals.data}
            aria-label={t('export.download')}
            className="bg-muted text-foreground hover:bg-muted/70 flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] font-medium transition-colors disabled:opacity-40 sm:px-3 [&_svg]:size-4"
          >
            <DownloadIcon />
            {/* Phones: just the icon, so the tabs beside it fit. */}
            <span className="max-sm:hidden">{t('export.download')}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={6} className="w-48 rounded-lg p-1.5">
            <DropdownMenuItem className="gap-2.5 py-2" onClick={() => void take.pdf(viewRows, viewTitle, dayName)}>
              <FileDownIcon />
              {t('export.pdf')}
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2.5 py-2" onClick={() => take.csv(viewRows, viewTitle, dayName)}>
              <SheetIcon />
              {t('export.csv')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        ) : null}
        {/* All | Exchange | Sallam, as Barista's segment tabs: the pill slides to the one picked. */}
        <div role="tablist" aria-label={t('views.label')} className="flex min-w-0 flex-1 rounded-md bg-black/[0.06] p-0.5 sm:flex-none dark:bg-white/[0.08]">
          {VIEWS.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={cn(
                'relative flex-1 rounded-[5px] px-3 py-1.5 text-sm font-medium outline-none transition-colors sm:flex-none sm:py-1 sm:text-[13px]',
                view === value ? 'text-background' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {view === value ? <motion.span layoutId="profit-view" transition={{ type: 'spring', stiffness: 245, damping: 36, mass: 1.2 }} className="bg-foreground absolute inset-0 rounded-[5px]" /> : null}
              <span className="relative">{t(`views.${value}`)}</span>
            </button>
          ))}
        </div>
        </div>
        <ExchangeDialog open={exchanging} onClose={() => setExchanging(false)} shopId={workspace.id} />
        <DateWheel open={wheelOpen} onOpenChange={setWheelOpen} value={day} latest={today} firstYear={Number(today.slice(0, 4)) - 2} onPick={setDay} onToday={() => setDay(today)} />
      </div>

      {/* More than one shop: each one's profit for what's showing, then all of them together. */}
      {many ? (
        <div role="list" data-no-swipe aria-label={t('byShop')} className="scrollbar-none flex shrink-0 gap-2 overflow-x-auto pt-4">
          {shops.map((shop) => {
            const own = viewRows.filter((row) => row.shop?.id === shop.id);
            return (
              <div key={shop.id} role="listitem" className="bg-card flex min-w-52 shrink-0 items-center gap-3 rounded-lg px-3 py-2.5">
                <ShopBadge id={shop.id} name={shop.name} className="size-8 rounded-md text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{shop.name}</p>
                  <p className="text-muted-foreground text-xs tabular-nums">{t('card.count', { count: own.length })}</p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{loaded ? <Amounts money={addUp(own.map((row) => row.profit))} /> : '…'}</span>
              </div>
            );
          })}
          <div role="listitem" className="bg-foreground/[0.04] flex min-w-44 shrink-0 items-center gap-3 rounded-lg px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{t('together')}</p>
              <p className="text-muted-foreground text-xs tabular-nums">{t('card.count', { count: viewRows.length })}</p>
            </div>
            <span className="text-sm font-semibold tabular-nums">{loaded ? <Amounts money={addUp(viewRows.map((row) => row.profit))} /> : '…'}</span>
          </div>
        </div>
      ) : null}

      {phone ? (
        <PhoneDays
          pagerRef={pager}
          day={day}
          today={today}
          shops={shops}
          view={view}
          shopNames={shopNames}
          onSettle={setDay}
          onAddExchange={() => setExchanging(true)}
        />
      ) : (
      <motion.div
        key={day}
        initial={slide === 0 ? false : { opacity: 0, x: (rtl ? -1 : 1) * slide * 48 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-0 flex-1 flex-col"
      >
      {view === 'all' ? (
        <div ref={box} style={{ '--split': `${split}%` } as CSSProperties} className="flex min-h-0 flex-1 flex-col gap-6 pt-4 lg:flex-row lg:gap-0">
          <div className="flex min-h-0 min-w-0 flex-col lg:w-(--split) lg:flex-none lg:pe-6">{column(t('exchange'), exchange)}</div>
          {/* The line down the middle, a grip in its middle; drag it sideways, double-click to centre it. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t('views.resize')}
            aria-valuenow={Math.round(split)}
            tabIndex={0}
            onPointerDown={startDrag}
            onDoubleClick={() => setSplit(50)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') setSplit((s) => Math.max(25, s - 2));
              if (event.key === 'ArrowRight') setSplit((s) => Math.min(75, s + 2));
            }}
            className="group relative -mx-2 hidden w-4 shrink-0 cursor-col-resize touch-none justify-center self-stretch outline-none lg:flex"
          >
            <span className={cn('h-full w-px transition-colors duration-150', dragging ? 'bg-ring' : 'bg-border group-hover:bg-ring group-focus-visible:bg-ring')} />
            <span
              aria-hidden
              className={cn(
                'bg-background absolute top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 rounded-full px-1 py-2 transition-colors duration-150',
                dragging ? 'text-ring' : 'text-muted-foreground group-hover:text-ring group-focus-visible:text-ring',
              )}
            >
              <span className="size-1 rounded-full bg-current" />
              <span className="size-1 rounded-full bg-current" />
              <span className="size-1 rounded-full bg-current" />
            </span>
          </div>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:ps-6">{column(t('sallam'), sallam)}</div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col pt-4">{view === 'exchange' ? column(t('exchange'), exchange) : column(t('sallam'), sallam)}</div>
      )}
      </motion.div>
      )}
    </div>
  );
}

/* ── Phones: the days side by side ───────────────────────────────────── */

/** What the header's arrows ask the pager: scroll a day back (-1) or on (1). */
interface Pager {
  go: (by: -1 | 1) => void;
}

/** One day's deals, as the page shows them (All: Exchange over Sallam), each day reading its own. */
function DayPane({ day, today, shops, view, shopNames, onAddExchange }: { day: string; today: string; shops: { id: string; name: string }[]; view: View; shopNames: string | undefined; onAddExchange: () => void }) {
  const t = useTranslations('profit');
  const locale = useLocale();
  const isToday = day === today;
  const loaded = useDealsOfShops(shops, isToday ? undefined : day);
  const rows: ShopDealRow[] = loaded ?? [];
  const dayName = isToday ? t('card.today') : new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
  const card = (kind: 'exchange' | 'sallam') => (
    <DealsCard
      title={t(kind)}
      scope={dayName}
      sub={kind === 'exchange' ? t('card.exchangeSub', { day: dayName }) : t('card.sallamSub', { day: dayName })}
      rows={rows.filter((row) => dealSection(row.deal) === kind)}
      loading={!loaded}
      addLabel={kind === 'exchange' ? t('card.addExchange') : t('card.addSallam')}
      onAdd={() => (kind === 'exchange' ? onAddExchange() : gooeyToast.info(t('card.sallamSoon')))}
      empty={kind === 'exchange' ? t('card.noExchange') : t('card.noSallam')}
      shops={shopNames}
    />
  );
  return (
    <div className="flex flex-col gap-6 pt-4">
      {view !== 'sallam' ? card('exchange') : null}
      {view !== 'exchange' ? card('sallam') : null}
    </div>
  );
}

/**
 * The days on a phone, as Milo's Tasks: the day before, the day, and the
 * day after (none after today) side by side in one row that scrolls
 * sideways and snaps a day to a screen. The neighbouring day follows the
 * finger as you drag; once the row comes to rest on it, it's the day, and
 * the row quietly re-centres on it. The arrows scroll it the same way.
 */
function PhoneDays({
  pagerRef,
  day,
  today,
  shops,
  view,
  shopNames,
  onSettle,
  onAddExchange,
}: {
  pagerRef: RefObject<Pager | null>;
  day: string;
  today: string;
  shops: { id: string; name: string }[];
  view: View;
  shopNames: string | undefined;
  onSettle: (day: string) => void;
  onAddExchange: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const days = [addDays(day, -1), day, ...(day < today ? [addDays(day, 1)] : [])];

  // The pane showing a given day.
  const paneOf = (date: string) => row.current?.querySelector<HTMLElement>(`[data-day="${date}"]`) ?? null;
  // Each new day: the row sits on it, without a scroll anyone sees.
  useLayoutEffect(() => {
    paneOf(day)?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'instant' });
  }, [day]);

  // The arrows: a smooth scroll to the next pane; settling does the rest.
  useEffect(() => {
    pagerRef.current = {
      go: (by) => paneOf(addDays(day, by))?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' }),
    };
    return () => {
      pagerRef.current = null;
    };
  }, [day, pagerRef]);

  // Once the row is at rest, the pane lined up with it is the day.
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      const left = element.getBoundingClientRect().left;
      const pane = [...element.querySelectorAll<HTMLElement>('[data-day]')].find((each) => Math.abs(each.getBoundingClientRect().left - left) < 4);
      const date = pane?.dataset.day;
      if (date && date !== day) onSettle(date);
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 120);
    };
    // The moment it stops where the browser says so (scrollend); the short wait is for browsers without it.
    const onScrollEnd = () => {
      clearTimeout(timer);
      settle();
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    element.addEventListener('scrollend', onScrollEnd);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('scroll', onScroll);
      element.removeEventListener('scrollend', onScrollEnd);
    };
  }, [day, onSettle]);

  return (
    <div ref={row} className="scrollbar-none -mx-4 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain">
      {days.map((date) => (
        <div key={date} data-day={date} className="w-full shrink-0 snap-start snap-always px-4">
          <DayPane day={date} today={today} shops={shops} view={view} shopNames={shopNames} onAddExchange={onAddExchange} />
        </div>
      ))}
    </div>
  );
}
