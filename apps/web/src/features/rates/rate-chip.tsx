'use client';

import { ratedCurrencies } from '@sarrif/core';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useDaySummary } from '@/features/home/queries';
import { useShopDay } from '@/features/workspaces/shop-day';
import { useWorkspace } from '@/features/workspaces/workspace-context';
import { cn } from '@/lib/utils';

import { formatMarket } from './format-market';
import { RatesDialog } from './rates-dialog';

/**
 * Today's rate, on every page (at the end of the page tabs): "Today's rate
 * 129.61", or "Set today's rate" while it's missing. People who can set it
 * tap it to change it, right where they are.
 */
export function RateChip({ onlyWhenSet = false }: { /** Hidden while the rate is missing (Home: the strip at the top asks for it). */ onlyWhenSet?: boolean }) {
  const t = useTranslations('rates');
  const { workspace, can } = useWorkspace();
  const { today } = useShopDay();
  const day = useDaySummary(workspace.id);
  const summary = day.data;
  const [open, setOpen] = useState(false);
  // Still loading: nothing yet. Failed to load: still the way to set the rate
  // (an empty board), never no button at all (2026-11-30).
  if (!summary && !day.isError) return null;
  const board = summary?.board ?? { base: workspace.baseCurrency, rates: {} };
  const rate = board.rates.KES?.buy;
  const canSet = can('set_rates');
  if (onlyWhenSet && !rate) return null;

  return (
    <>
      <button
        type="button"
        disabled={!canSet}
        onClick={() => setOpen(true)}
        className={cn(
          'flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-md:px-3',
          rate ? 'bg-card text-foreground enabled:hover:bg-card/70' : 'bg-orange-500/15 text-orange-600 enabled:hover:bg-orange-500/25 dark:text-orange-400',
        )}
      >
        {rate ? (
          <>
            <span className="text-muted-foreground whitespace-nowrap">{t('chip')}</span>
            <bdi dir="ltr" className="font-semibold tabular-nums">
              {formatMarket(rate)}
            </bdi>
          </>
        ) : (
          t('chipMissing')
        )}
      </button>
      <RatesDialog open={open} onOpenChange={setOpen} workspaceId={workspace.id} date={today} currencies={ratedCurrencies(workspace)} board={board} />
    </>
  );
}
