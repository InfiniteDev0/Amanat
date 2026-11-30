'use client';

import { useCallback, useEffect, useRef } from 'react';

// A drawer that closes the way a real one does (Manasik's phone UI): pull it
// down from anywhere (the handle, the title, or its content once that's
// scrolled to the top) and it follows your finger. Let go past a quarter of
// its height, or with a flick, and it slides the rest of the way down; short
// of that it springs back. Phones only.

/** iOS's own sheet curve. */
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
/** A flick this fast (px per ms) closes it whatever the distance. */
const FLICK = 0.5;

/** The nearest scrolling box from the touch up to the drawer itself, if any. */
function scrollerOf(target: EventTarget | null, drawer: HTMLElement): HTMLElement | null {
  for (let node = target as HTMLElement | null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    if (node === drawer) break;
  }
  return null;
}

/**
 * A ref for the drawer's own element. `onClose` is called once it has slid out
 * of sight, so the drawer's closing animation starts from off screen.
 */
export function useDragToClose(onClose: () => void): (element: HTMLElement | null) => void {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const detach = useRef<(() => void) | null>(null);

  return useCallback((element: HTMLElement | null) => {
    detach.current?.();
    detach.current = null;
    if (!element || !window.matchMedia('(max-width: 767px)').matches) return;

    let start: { y: number; x: number; at: number; scroller: HTMLElement | null } | null = null;
    let locked: boolean | null = null;
    let dy = 0;

    const place = (y: number, animate: boolean) => {
      element.style.transition = animate ? `transform 300ms ${EASE}` : 'none';
      element.style.transform = y > 0 ? `translateY(${y}px)` : '';
    };

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (event.touches.length !== 1 || !touch) return;
      start = { y: touch.clientY, x: touch.clientX, at: event.timeStamp, scroller: scrollerOf(event.target, element) };
      locked = null;
      dy = 0;
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const y = touch.clientY - start.y;
      const x = touch.clientX - start.x;
      if (locked === null) {
        if (Math.hypot(x, y) < 6) return;
        // Only a pull downward, and only once whatever it's on is at its top.
        locked = y > 0 && Math.abs(y) > Math.abs(x) && (!start.scroller || start.scroller.scrollTop <= 0);
        if (!locked) {
          start = null;
          return;
        }
      }
      event.preventDefault();
      dy = Math.max(0, y);
      place(dy, false);
    };
    const onEnd = (event: TouchEvent) => {
      if (!start || !locked) {
        start = null;
        return;
      }
      const speed = dy / Math.max(1, event.timeStamp - start.at);
      start = null;
      if (dy > element.offsetHeight * 0.25 || speed > FLICK) {
        place(element.offsetHeight + 40, true);
        window.setTimeout(() => close.current(), 260);
        // A sheet that stays mounted (Konsta's) must open from its own place next time.
        window.setTimeout(() => {
          element.style.transition = '';
          element.style.transform = '';
        }, 700);
      } else {
        place(0, true);
      }
    };

    element.addEventListener('touchstart', onStart, { passive: true });
    // Not passive: once it's a pull, the content underneath mustn't scroll too.
    element.addEventListener('touchmove', onMove, { passive: false });
    element.addEventListener('touchend', onEnd);
    element.addEventListener('touchcancel', onEnd);
    detach.current = () => {
      element.removeEventListener('touchstart', onStart);
      element.removeEventListener('touchmove', onMove);
      element.removeEventListener('touchend', onEnd);
      element.removeEventListener('touchcancel', onEnd);
    };
  }, []);
}
