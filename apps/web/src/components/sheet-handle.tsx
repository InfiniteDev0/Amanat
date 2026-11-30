/** The grab handle at the top of a phone sheet (phone-sheet.ts); hidden on computers. */
export function SheetHandle() {
  return <span aria-hidden className="bg-muted-foreground/30 mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full md:hidden" />;
}
