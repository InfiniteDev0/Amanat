'use client';

import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

import { useDragToClose } from './drag-to-close';

/**
 * The phone's sheet, as Manasik's: it rises from the bottom with rounded top
 * corners, a grab handle and ✕, keeps you where you were, and goes away by
 * pulling it down from anywhere (drag-to-close.ts).
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  closeLabel,
  action,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  closeLabel: string;
  /** Top end, instead of ✕: a ✓ to save, for instance. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const dragRef = useDragToClose(() => onOpenChange(false));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        ref={dragRef}
        side="bottom"
        showCloseButton={false}
        className={cn(
          'bg-background max-h-[94dvh] gap-0 rounded-t-[1.75rem] border-t-0 p-0 pb-[env(safe-area-inset-bottom)] shadow-none',
          // Rises from, and goes back to, below the screen: not a short fade.
          'duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:opacity-100 data-starting-style:opacity-100 data-[side=bottom]:data-ending-style:translate-y-full data-[side=bottom]:data-starting-style:translate-y-full',
          className,
        )}
      >
        {/* The handle and the title bar. */}
        <div className="shrink-0 px-4 pt-2 pb-2 select-none">
          <div className="bg-muted-foreground/30 mx-auto h-1.5 w-10 rounded-full" />
          <div className="mt-2 grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2">
            <span />
            <SheetTitle className="truncate text-center text-base font-semibold">{title}</SheetTitle>
            <span className="flex justify-end gap-2">
              {action ?? (
                <button
                  type="button"
                  aria-label={closeLabel}
                  onClick={() => onOpenChange(false)}
                  className="bg-muted text-foreground/70 flex size-9 items-center justify-center rounded-full"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </span>
          </div>
          <SheetDescription className="sr-only">{title}</SheetDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
