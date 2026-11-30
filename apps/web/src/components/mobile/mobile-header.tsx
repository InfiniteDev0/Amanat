'use client';

import { LiquiGlass } from '@liqui-design/glass';
import { LANGUAGES } from '@sarrif/core';
import { ChevronDownIcon, ChevronRightIcon, GemIcon, LogOutIcon, MonitorSmartphoneIcon, MoonIcon, StoreIcon, SunIcon, UserRoundCogIcon, UsersIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';

import { Flag } from '@/components/flag';
import { LOCALE_FLAG, useSwitchLocale } from '@/components/locale-switcher';
import { useShopTicks } from '@/components/layout/shops-menu';
import { Photo } from '@/components/layout/user-menu';
import { ActivityLog } from '@/features/activity/activity-log';
import { ActivityGlyph } from '@/features/activity/activity-sheet';
import { AccountSettingsDialog } from '@/features/auth/account-settings-dialog';
import { useSession } from '@/features/auth/queries';
import { SignOutEverywhereDialog } from '@/features/auth/sign-out-everywhere-dialog';
import { useSignOutAndLeave } from '@/features/auth/use-sign-out-and-leave';
import { PlansDialog } from '@/features/billing/plans-dialog';
import { NewShopDialog } from '@/features/home/new-shop-dialog';
import { NotificationsButton } from '@/features/notifications/notifications-sheet';
import { PeopleDialog } from '@/features/team/people-dialog';
import { useTheme } from '@/features/theme/use-theme';
import { useWorkspace, WorkspaceProvider } from '@/features/workspaces/workspace-context';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

import { BottomSheet } from './bottom-sheet';

// Phones only, instead of the top bar and the sidebar (Manasik's phone UI):
// you on the start side, the activity log and the bell on the end. Your name
// opens You & settings, a sheet from the bottom with everything the name menu
// has on a computer.

/** The header's icon buttons, side by side in one glass capsule (as iOS's): round, the thumb's size. */
const HEADER_ICON =
  'flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--lq-text)] outline-none active:bg-black/10 dark:active:bg-white/10 [&_svg]:size-5';

/** One row of the sheet: icon, name, chevron. */
function Row({ icon, label, onClick, danger = false }: { icon: ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('active:bg-muted flex h-14 w-full items-center gap-4 px-5 text-base', danger && 'text-destructive')}>
      <span className={cn('flex shrink-0 [&_svg]:size-5', danger ? 'text-destructive' : 'text-foreground/70')}>{icon}</span>
      <span className="flex-1 text-start">{label}</span>
      {danger ? null : <ChevronRightIcon className="text-muted-foreground size-4 shrink-0 rtl:rotate-180" />}
    </button>
  );
}

/** Two or three choices side by side in a soft track, the chosen one lifted out. */
function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <div className="bg-muted flex rounded-full p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium [&_svg]:size-4',
            value === option.value ? 'bg-background text-foreground' : 'text-muted-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

type Dialog = 'settings' | 'plans' | 'everywhere' | 'people' | 'newShop';

/** You & settings: you, your account and plan, people and shops, light or dark, the language, signing out. */
function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations();
  const user = useSession().data;
  const { role } = useWorkspace();
  const locale = useLocale();
  const { theme, setTheme } = useTheme();
  const { switchTo } = useSwitchLocale();
  const signOut = useSignOutAndLeave();
  const { about, main } = useShopTicks();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  // The sheet goes first, then the dialog opens over the page.
  const show = (next: Dialog) => {
    onOpenChange(false);
    setDialog(next);
  };
  const dialogProps = (which: Dialog) => ({ open: dialog === which, onOpenChange: (next: boolean) => setDialog(next ? which : null) });
  if (!user) return null;

  return (
    <>
      <BottomSheet open={open} onOpenChange={onOpenChange} title={t('shell.profile')} closeLabel={t('shell.closePanel')}>
        <div className="flex flex-col items-center gap-1 px-5 pt-3 pb-5">
          <Photo name={user.name} src={user.avatar} className="size-20 rounded-full text-3xl" />
          <p className="mt-3 text-center text-2xl font-semibold tracking-tight">{user.name}</p>
          <p className="text-muted-foreground truncate text-sm">
            {t(`roles.${role}`)}
            {user.email ? ` · ${user.email}` : ''}
          </p>
        </div>

        <nav className="border-border border-t py-2">
          <Row icon={<UserRoundCogIcon />} label={t('me.menu')} onClick={() => show('settings')} />
          <Row icon={<GemIcon />} label={t('shell.plan')} onClick={() => show('plans')} />
          {about ? <Row icon={<UsersIcon />} label={t('shell.people')} onClick={() => show('people')} /> : null}
          {main ? <Row icon={<StoreIcon />} label={t('shell.createShop')} onClick={() => show('newShop')} /> : null}
        </nav>

        <div className="border-border flex items-center gap-4 border-t px-5 py-4">
          <span className="flex-1 text-base">{t('theme.label')}</span>
          <Segmented
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: <><SunIcon />{t('theme.light')}</> },
              { value: 'dark', label: <><MoonIcon />{t('theme.dark')}</> },
            ]}
          />
        </div>

        <div className="border-border flex flex-col gap-3 border-t px-5 py-4">
          <span className="text-base">{t('language.label')}</span>
          <Segmented
            value={locale}
            onChange={(next) => switchTo(next)}
            options={LANGUAGES.map((language) => ({
              value: language,
              label: (
                <span lang={language} className="flex items-center gap-1.5">
                  <Flag code={LOCALE_FLAG[language]} />
                  {t(`language.${language}`)}
                </span>
              ),
            }))}
          />
        </div>

        <div className="border-border border-t py-2 pb-4">
          <Row icon={<LogOutIcon />} label={t('common.signOut')} onClick={() => signOut()} danger />
          <Row icon={<MonitorSmartphoneIcon />} label={t('auth.everywhere.menu')} onClick={() => show('everywhere')} danger />
        </div>
      </BottomSheet>

      <AccountSettingsDialog {...dialogProps('settings')} />
      <PlansDialog {...dialogProps('plans')} />
      <SignOutEverywhereDialog {...dialogProps('everywhere')} />
      {about ? (
        <WorkspaceProvider workspace={about.workspace} role={about.role}>
          <PeopleDialog {...dialogProps('people')} />
        </WorkspaceProvider>
      ) : null}
      {main ? <NewShopDialog {...dialogProps('newShop')} main={main.workspace} /> : null}
    </>
  );
}

/** The phone's top: you (opens You & settings), then the activity log and the bell. */
export function MobileHeader() {
  const t = useTranslations('shell');
  const user = useSession().data;
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Settings has you at its own top (photo, name), so no header there.
  if (/^\/w\/[^/]+\/settings/.test(pathname)) return null;

  return (
    <header className="flex shrink-0 items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2 md:hidden">
      <button type="button" onClick={() => setOpen(true)} aria-label={t('accountMenu')} className="flex min-w-0 flex-1 touch-manipulation items-center gap-2.5 outline-none">
        <Photo name={user?.name ?? ''} src={user?.avatar ?? null} className="size-10 rounded-xl text-lg" />
        {/* Your photo only (the user, 2026-11-30): Home's greeting says your name. */}
        {/* <span className="max-w-40 truncate text-xl font-semibold tracking-tight">{user?.name}</span> */}
        <ChevronDownIcon className="text-foreground/60 size-5 shrink-0" />
      </button>
      {/* The activity log and the bell in one glass capsule. */}
      <LiquiGlass radius={24} blur={1} frost={0.35} refraction={40} bezel={12} contentClassName="flex items-center gap-0.5 p-1">
        <ActivityLog className={cn(HEADER_ICON, '[&_svg]:size-[19px]')}>
          <ActivityGlyph />
        </ActivityLog>
        <NotificationsButton className={HEADER_ICON} />
      </LiquiGlass>
      <ProfileSheet open={open} onOpenChange={setOpen} />
    </header>
  );
}
