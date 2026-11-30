'use client';

import { useQueryClient } from '@tanstack/react-query';
import { RotateCwIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

// Phones, as Manasik's: pull the page down from the top to refresh it, the
// way a native app's list does (React Native's RefreshControl). A circle
// follows the finger, its arrow turning; let go past the mark and it spins
// while every figure on screen is fetched again (not a page reload: you stay
// where you are), then tucks away.

/** How far (px, after the drag's resistance) the pull must go to count. */
const PULL_AT = 64;
/** How far the circle can follow the finger. */
const PULL_MAX = 96;

export function PullToRefresh() {
  const t = useTranslations('shell');
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    const box = document.querySelector<HTMLElement>('[data-app-scroll]');
    if (!box) return;
    let start: { x: number; y: number } | null = null;
    // Decided on the first real move: down is a pull, anything else is left alone.
    let pulling: boolean | null = null;
    let distance = 0;

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      start = busy.current || event.touches.length !== 1 || box.scrollTop > 0 || !touch ? null : { x: touch.clientX, y: touch.clientY };
      pulling = null;
      distance = 0;
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (pulling === null && Math.hypot(dx, dy) > 8) pulling = dy > 0 && dy > Math.abs(dx) && box.scrollTop <= 0;
      if (!pulling) return;
      if (event.cancelable) event.preventDefault();
      // Harder the further it goes, like a rubber band.
      distance = Math.min(PULL_MAX, Math.max(0, dy) * 0.5);
      setPull(distance);
    };
    const onEnd = () => {
      if (!pulling) return;
      start = null;
      pulling = null;
      if (distance < PULL_AT) {
        setPull(0);
        return;
      }
      busy.current = true;
      setRefreshing(true);
      setPull(PULL_AT);
      // Everything on screen again, from the database; at least a moment of spin, so it reads.
      void Promise.all([queryClient.invalidateQueries(), new Promise((done) => setTimeout(done, 600))]).finally(() => {
        busy.current = false;
        setRefreshing(false);
        setPull(0);
      });
    };

    box.addEventListener('touchstart', onStart, { passive: true });
    box.addEventListener('touchmove', onMove, { passive: false });
    box.addEventListener('touchend', onEnd);
    box.addEventListener('touchcancel', onEnd);
    return () => {
      box.removeEventListener('touchstart', onStart);
      box.removeEventListener('touchmove', onMove);
      box.removeEventListener('touchend', onEnd);
      box.removeEventListener('touchcancel', onEnd);
    };
  }, [queryClient]);

  const shown = pull > 0 || refreshing;
  return (
    // On the top edge of the scrolling area, under the header.
    <div aria-hidden={!refreshing} className="pointer-events-none relative z-20 h-0 md:hidden">
      <span
        role={refreshing ? 'status' : undefined}
        aria-label={refreshing ? t('refreshing') : undefined}
        className="bg-card absolute start-1/2 top-0 flex size-9 -translate-x-1/2 items-center justify-center rounded-full shadow-md rtl:translate-x-1/2"
        style={{
          translate: `0 ${pull - 40}px`,
          opacity: shown ? Math.min(1, pull / PULL_AT) : 0,
          transition: pull === 0 || refreshing ? 'translate 200ms ease-out, opacity 200ms ease-out' : 'none',
        }}
      >
        <RotateCwIcon
          className={cn('size-4', refreshing && 'animate-spin', pull >= PULL_AT ? 'text-foreground' : 'text-muted-foreground')}
          style={refreshing ? undefined : { transform: `rotate(${(pull / PULL_AT) * 270}deg)` }}
        />
      </span>
    </div>
  );
}
