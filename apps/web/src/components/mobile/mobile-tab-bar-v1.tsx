'use client';

import { gooeyToast } from 'goey-toast';
import { LayoutGridIcon, PlusIcon, XIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { ExchangeDialog } from '@/features/home/exchange-dialog';
import { ACTION_ICONS, SHOP_ACTIONS, type ShopAction } from '@/features/home/shop-actions';
import { useMyWorkspaces } from '@/features/workspaces/queries';
import { hrefFor, isLinkActive, NAV_FOOT, NAV_MAIN } from '@/features/workspaces/navigation';
import { PeopleDialog } from '@/features/team/people-dialog';
import { WorkspaceProvider } from '@/features/workspaces/workspace-context';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { directionOf } from '@/i18n/routing';
import { maskStyle } from '@/lib/mask';
import { cn } from '@/lib/utils';

import { BottomSheet } from './bottom-sheet';

// Phones only, as Manasik's: the sidebar gives way to a bar floating at the
// bottom: four pages, each an icon over its name, the one you're on in a
// lighter pill, and More, which grows the bar upward into a panel of the rest.
// The main action, +, is its own round button beside it, and opens Create.
// Every target is at least 44px.

/**
 * iPhone glass: see-through, blurred and colour-boosted from what's behind, a
 * bright hairline round the edge and a light catch along the top; frosted
 * white in light mode, smoked in dark.
 */
export const GLASS = cn(
  'border border-white/70 bg-white/55 backdrop-blur-2xl backdrop-saturate-200',
  'shadow-[0_10px_40px_-8px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(255,255,255,0.25)]',
  'dark:border-white/15 dark:bg-neutral-900/45',
  'dark:shadow-[0_10px_40px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(255,255,255,0.04)]',
);

/** The sidebar's active icon: its yellow-to-green gradient (nav-main.tsx). */
const ACTIVE_ICON = 'bg-[linear-gradient(135deg,#ffd600,#00d078)]';

/** Each action's colour, as Home's quick actions have them. */
const TILE: Record<ShopAction, string> = {
  exchange: 'bg-emerald-500',
  sallam: 'bg-sky-500',
  move: 'bg-violet-500',
  amanat: 'bg-amber-500',
  expense: 'bg-rose-500',
};

/** More's panel: Settings and Trash (the sidebar's foot), and People (a dialog). */
type App = { key: 'settings' | 'trash'; icon: string; href: string } | { key: 'team'; icon: string; href: null };

/** The first phone bar (CSS glass), kept for reference: the liqui.design one replaced it on 2026-11-30. */
export function MobileTabBarV1({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const rtl = directionOf(useLocale()) === 'rtl';
  const shops = useMyWorkspaces().data ?? [];
  const shop = shops.find((m) => m.workspace.id === workspaceId);
  const [creating, setCreating] = useState(false);
  const [exchange, setExchange] = useState(false);
  const [people, setPeople] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // The tab just touched lights up at once, before its page has arrived.
  const [pending, setPending] = useState<string | null>(null);
  // A new page: the pending tab has arrived, and More's panel folds away.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setPending(null);
    setMoreOpen(false);
  }

  const tabs = NAV_MAIN.map((item) => ({ key: item.key, icon: item.icon, href: hrefFor(workspaceId, item), here: isLinkActive(pathname, workspaceId, item) }));
  const moreIndex = tabs.length;
  const apps: App[] = [
    ...NAV_FOOT.map((item) => ({ key: item.key as 'settings' | 'trash', icon: item.icon, href: hrefFor(workspaceId, item) })),
    { key: 'team', icon: '/clients.svg', href: null },
  ];
  const appHere = (app: App) => app.href !== null && (pathname === app.href || pathname.startsWith(`${app.href}/`));
  // Which tab the page is under: its own, or More for any other page of the shop.
  const own = tabs.findIndex((tab) => tab.here);
  const pageTab = own >= 0 ? own : pathname.startsWith('/w/') ? moreIndex : -1;
  const activeIndex = moreOpen ? moreIndex : pending ? tabs.findIndex((tab) => tab.href === pending) : pageTab;

  // The panel folds first, then the page slides in.
  const openApp = (app: App) => {
    setMoreOpen(false);
    if (app.href === null) setPeople(true);
    else {
      const href = app.href;
      window.setTimeout(() => router.push(href), 160);
    }
  };
  const create = (action: ShopAction) => {
    setCreating(false);
    if (action === 'exchange') setExchange(true);
    else gooeyToast.info(t('home.actions.soon'));
  };

  const tabLook = (active: boolean) =>
    cn(
      'relative flex h-12 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-1 rounded-full transition-colors duration-150',
      active ? 'text-foreground' : 'text-foreground/55',
    );

  return (
    <>
      <BottomSheet open={creating} onOpenChange={setCreating} title={t('shell.create')} closeLabel={t('shell.closePanel')}>
        <ul className="flex flex-col px-3 pt-1 pb-4">
          {SHOP_ACTIONS.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => create(id)} className="active:bg-muted flex w-full items-center gap-4 rounded-2xl px-2 py-3 text-start">
                <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl text-white [&_svg]:size-6', TILE[id])}>{ACTION_ICONS[id]}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] font-medium">{t(`home.quick.${id}`)}</span>
                  <span className="text-muted-foreground truncate text-sm">{t(`home.quick.${id}Hint`)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
      <ExchangeDialog open={exchange} onClose={() => setExchange(false)} shopId={workspaceId} />
      {shop ? (
        <WorkspaceProvider workspace={shop.workspace} role={shop.role}>
          <PeopleDialog open={people} onOpenChange={setPeople} />
        </WorkspaceProvider>
      ) : null}

      {/* The bottom of the screen fades into a soft blur behind the bar; the page scrolls away under it. */}
      <div
        aria-hidden
        className="from-background/85 pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[calc(env(safe-area-inset-bottom)+7rem)] bg-gradient-to-t to-transparent backdrop-blur-md [mask-image:linear-gradient(to_top,black_40%,transparent)] md:hidden"
      />

      {/* More open: a tap anywhere else closes it. */}
      {moreOpen ? (
        <button
          type="button"
          aria-label={t('shell.closePanel')}
          onClick={() => setMoreOpen(false)}
          className="animate-in fade-in absolute inset-0 z-35 bg-black/10 duration-200 md:hidden dark:bg-black/30"
        />
      ) : null}

      <nav aria-label={t('nav.pages')} className="absolute inset-x-4 bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))] z-40 flex items-end md:hidden">
        {/* One glass shape. More makes it grow upward (the pages inside the bar
            itself, not a box floating over it) and fold back down again. */}
        <div className={cn('flex min-w-0 flex-1 flex-col overflow-hidden rounded-[30px] p-1.5', GLASS)}>
          <AnimatePresence initial={false}>
            {moreOpen ? (
              <motion.div
                key="apps"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-3 gap-x-2 gap-y-4 px-2.5 pt-4 pb-3">
                  {apps.map((app) => {
                    const here = appHere(app);
                    return (
                      <button
                        key={app.key}
                        type="button"
                        aria-current={here ? 'page' : undefined}
                        onClick={() => openApp(app)}
                        className="flex touch-manipulation flex-col items-center gap-1.5 active:scale-95"
                      >
                        <span className={cn('flex size-16 items-center justify-center rounded-2xl transition-colors', here ? 'bg-black/10 dark:bg-white/20' : 'bg-black/5 dark:bg-white/10')}>
                          <span aria-hidden className={cn('size-7', here ? ACTIVE_ICON : 'bg-foreground/50')} style={maskStyle(app.icon)} />
                        </span>
                        <span className={cn('w-full truncate text-center text-[13px]', here ? 'text-foreground font-semibold' : 'text-foreground/70')}>{t(`nav.${app.key}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* The tabs, with one pill under the one you're on, sliding across to the next. */}
          <div className="relative flex items-center justify-between">
            <span
              aria-hidden
              className={cn(
                'pointer-events-none absolute inset-y-0 start-0 w-1/5 rounded-full bg-black/[0.07] transition-[translate,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-white/15',
                activeIndex < 0 && 'opacity-0',
              )}
              style={{ translate: `${(rtl ? -1 : 1) * Math.max(0, activeIndex) * 100}% 0` }}
            />
            {tabs.map((tab, index) => (
              <Link
                key={tab.key}
                href={tab.href}
                onPointerDown={() => {
                  setPending(tab.href);
                  setMoreOpen(false);
                }}
                aria-current={index === activeIndex ? 'page' : undefined}
                className={tabLook(index === activeIndex)}
              >
                <span aria-hidden className="size-5 shrink-0 bg-current" style={maskStyle(tab.icon)} />
                <span className="text-[11px] leading-none font-medium">{t(`nav.${tab.key}`)}</span>
              </Link>
            ))}
            {/* More grows the bar rather than opening a page. */}
            <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((current) => !current)} className={tabLook(activeIndex === moreIndex)}>
              {moreOpen ? <XIcon aria-hidden className="size-5 shrink-0" /> : <LayoutGridIcon aria-hidden className="size-5 shrink-0" />}
              <span className="text-[11px] leading-none font-medium">{moreOpen ? t('shell.closePanel') : t('nav.more')}</span>
            </button>
          </div>
        </div>

        {/* + steps aside while More is open, and comes back when it closes. */}
        <AnimatePresence initial={false}>
          {moreOpen ? null : (
            <motion.button
              key="create"
              type="button"
              aria-label={t('shell.create')}
              onClick={() => setCreating(true)}
              initial={{ opacity: 0, scale: 0.6, width: 0, marginInlineStart: 0 }}
              animate={{ opacity: 1, scale: 1, width: 60, marginInlineStart: 12 }}
              exit={{ opacity: 0, scale: 0.6, width: 0, marginInlineStart: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className={cn('text-foreground flex h-15 shrink-0 touch-manipulation items-center justify-center overflow-hidden rounded-full active:scale-95', GLASS)}
            >
              <PlusIcon className="size-6" />
            </motion.button>
          )}
        </AnimatePresence>
      </nav>
    </>
  );
}
