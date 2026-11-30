'use client';

import { KonstaProvider, Sheet } from 'konsta/react';
import { type ReactNode, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

import { useDragToClose } from './drag-to-close';

const never = () => () => undefined;

/** iOS's grouped colours: the sheet behind, a group of rows on it (List `colors`). */
export const IOS_GROUP = { strongBgIos: 'bg-white dark:bg-[#2c2c2e]' };
/** iOS's segmented control: a grey track, the chosen one a lighter pill (Segmented `colors`). */
export const IOS_SEGMENTED = { strongBgIos: 'bg-[#767680]/12 dark:bg-[#767680]/24', strongHighlightBgIos: 'bg-white dark:bg-[#636366]' };

/** iOS's action blue, for Cancel and Save. */
const ACTION = 'flex h-11 min-w-16 items-center text-[17px] text-[#007aff] active:opacity-50 dark:text-[#0a84ff]';

/**
 * A form on a phone, as iOS draws it (Konsta UI, iOS theme): a sheet rising
 * from the bottom on the grouped grey, Cancel at the start and Save at the
 * end of its top bar, the title between them; pulled down to close. Its
 * contents are Konsta's grouped lists (colours: IOS_GROUP). Rendered on the
 * body, over the tab bar.
 */
export function IosSheet({
  open,
  onClose,
  title,
  cancelLabel,
  saveLabel,
  onSave,
  saving = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  cancelLabel: string;
  saveLabel: string;
  onSave: () => void;
  saving?: boolean;
  children: ReactNode;
}) {
  const dragRef = useDragToClose(onClose);
  // The body is there only in the browser.
  const mounted = useSyncExternalStore(never, () => true, () => false);
  if (!mounted) return null;

  return createPortal(
    <KonstaProvider theme="ios" dark>
      <div className="k-ios md:hidden">
        <Sheet
          ref={dragRef}
          opened={open}
          onBackdropClick={onClose}
          colors={{ bgIos: 'bg-[#f2f2f7] dark:bg-[#1c1c1e]' }}
          className="pb-safe z-[160]! max-h-[92dvh] overflow-y-auto overscroll-contain"
        >
          {/* The grab handle, then Cancel · title · Save on one line. */}
          <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-[#3c3c43]/30 dark:bg-[#ebebf5]/30" />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center px-4 pt-1">
            <button type="button" onClick={onClose} className={cn(ACTION, 'justify-self-start')}>
              {cancelLabel}
            </button>
            <span className="truncate text-[17px] font-semibold">{title}</span>
            <button type="button" onClick={onSave} disabled={saving} className={cn(ACTION, 'justify-end justify-self-end font-semibold disabled:opacity-40')}>
              {saveLabel}
            </button>
          </div>
          {children}
        </Sheet>
      </div>
    </KonstaProvider>,
    document.body,
  );
}
