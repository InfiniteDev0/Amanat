// A centred pop-up, on a phone, rises from the bottom as a sheet instead (as
// iOS does): full width, rounded top corners, above the home indicator,
// sliding up in and down out. Computers keep the pop-up as it was. Add it to
// a Base UI Dialog.Popup's classes, with <SheetHandle /> as its first child.
export const PHONE_SHEET =
  'max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rtl:translate-x-0 max-md:max-h-[92dvh] max-md:rounded-b-none max-md:rounded-t-[1.75rem] max-md:border-0 max-md:ring-0 max-md:shadow-none max-md:pb-[calc(env(safe-area-inset-bottom)+1.25rem)] max-md:transition-[opacity,scale,translate] max-md:duration-300 max-md:ease-[cubic-bezier(0.32,0.72,0,1)] max-md:data-starting-style:translate-y-full max-md:data-ending-style:translate-y-full max-md:data-starting-style:scale-100 max-md:data-ending-style:scale-100 max-md:data-starting-style:opacity-100 max-md:data-ending-style:opacity-100';
