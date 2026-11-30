'use client';

import { useLocale } from 'next-intl';
import { type CSSProperties, type ReactNode, useState } from 'react';

import { AppSidebar } from '@/components/app-sidebar';
import { PageBreadcrumb } from '@/components/layout/page-breadcrumb';
import { TopBar } from '@/components/layout/top-bar';
import { MobileHeader } from '@/components/mobile/mobile-header';
import { MobileTabBar } from '@/components/mobile/mobile-tab-bar';
import { PullToRefresh } from '@/components/mobile/pull-to-refresh';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { directionOf } from '@/i18n/routing';

/** What the sidebar's own toggle saves (components/ui/sidebar.tsx). */
const SIDEBAR_COOKIE = 'sidebar_state';

/** Folded unless the person opened it last time. */
function sidebarWasOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split('; ').includes(`${SIDEBAR_COOKIE}=true`);
}

/**
 * The app in three clean sections, on every page (Home and each shop):
 *
 * 1. Top bar: across the whole width: you (your account menu) and where you
 *    are, the activity log and the bell.
 * 2. Sidebar: a rounded card under it, folded to icons until opened
 *    (remembered). Home goes to /home; the other pages are the shop's
 *    (`workspaceId`: the shop you're in, or the main shop on Home).
 * 3. Main: a rounded, bordered panel beside it, where the page renders.
 *
 * Sidebar and main start at the same height and end the same gap above the
 * bottom. The setup wizard draws the same frame behind itself.
 *
 * Phones, as Manasik's: no top bar or sidebar. The main panel fills the
 * screen with your name, the activity log and the bell at its top, the page
 * scrolling under them, and the glass tab bar (with +) floating at the bottom.
 */
export function AppFrame({ title, workspaceId, children }: { title: ReactNode; workspaceId: string; children: ReactNode }) {
  const dir = directionOf(useLocale());
  const [defaultOpen] = useState(sidebarWasOpen);

  return (
    <div className="bg-background flex h-svh flex-col overflow-hidden">
      <div className="max-md:hidden">
        <TopBar title={title} />
      </div>
      <SidebarProvider
        defaultOpen={defaultOpen}
        className="min-h-0 flex-1"
        style={
          {
            '--sidebar-width': 'calc(var(--spacing) * 72)',
            // Wider than the 3rem default so the names under the icons fit when
            // the sidebar is folded.
            '--sidebar-width-icon': 'calc(var(--spacing) * 14)',
          } as CSSProperties
        }
      >
        {/* Below the top bar (h-11), not over it. The card's own padding (p-2,
            "inset") is the gap to the screen's edges and to the main panel. */}
        <AppSidebar variant="inset" dir={dir} workspaceId={workspaceId} className="top-12 bottom-0 h-auto pt-0" />
        <SidebarInset className="border-border mt-0! min-h-0 overflow-hidden rounded-sm! border max-md:fixed max-md:inset-0 max-md:rounded-none! max-md:border-0">
          <MobileHeader />
          {/* Phones: pull down from the top to refresh the figures. */}
          <PullToRefresh />
          {/* On a phone, room under every page for the bar floating over the bottom. */}
          <div data-app-scroll className="scrollbar-pill flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto max-md:overflow-x-hidden max-md:overscroll-contain max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden max-md:pb-[calc(env(safe-area-inset-bottom)+6rem)]">
            {children}
          </div>
          <MobileTabBar workspaceId={workspaceId} />
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

/** A shop's pages: the frame with Home › the shop › the page in the top bar. */
export function WorkspaceFrame({ workspaceId, shopName, children }: { workspaceId: string; shopName: string; children: ReactNode }) {
  return (
    <AppFrame title={<PageBreadcrumb shop={{ id: workspaceId, name: shopName }} />} workspaceId={workspaceId}>
      {children}
    </AppFrame>
  );
}
