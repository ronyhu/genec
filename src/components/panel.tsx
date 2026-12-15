// The large surface that holds a page. It fills the window and lets the background light through.
export function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-sheet-edge bg-sheet shadow-sheet">{children}</div>
  );
}
