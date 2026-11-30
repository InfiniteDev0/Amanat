'use client';

import { ChevronLeftIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale } from 'next-intl';
import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { directionOf } from '@/i18n/routing';

const never = () => () => undefined;

/**
 * A page pushed on a phone, as iOS does it: it slides in from the side over
 * the whole screen (the tab bar too), ‹ and where you came from at the top
 * start, its title in the middle; Back slides it out the way it came.
 */
export function PhonePage({ open, onBack, backLabel, title, children }: { open: boolean; onBack: () => void; backLabel: string; title: string; children: ReactNode }) {
  const rtl = directionOf(useLocale()) === 'rtl';
  const mounted = useSyncExternalStore(never, () => true, () => false);
  if (!mounted) return null;
  const off = rtl ? '-100%' : '100%';

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="page"
          role="dialog"
          aria-label={title}
          initial={{ x: off }}
          animate={{ x: 0 }}
          exit={{ x: off }}
          transition={{ type: 'tween', duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          className="bg-background fixed inset-0 z-[120] flex flex-col pt-[env(safe-area-inset-top)] md:hidden"
        >
          <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center px-2 py-2">
            <button type="button" onClick={onBack} className="flex h-11 min-w-0 items-center gap-0.5 text-[17px] text-[#007aff] active:opacity-50 dark:text-[#0a84ff]">
              <ChevronLeftIcon className="size-7 shrink-0 rtl:rotate-180" />
              <span className="truncate">{backLabel}</span>
            </button>
            <span className="truncate px-2 text-[17px] font-semibold">{title}</span>
            <span />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+2rem)]">{children}</div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
