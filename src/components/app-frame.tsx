import { Sidebar } from './sidebar';

// The side menu next to the page.
export const AppFrame = ({ navigation, wide, children }: { navigation: React.ReactNode; wide?: boolean; children: React.ReactNode }) => {
  return (
    <div className={`flex min-h-dvh flex-col lg:flex-row ${wide ? '[--sidebar:--spacing(72)]' : '[--sidebar:--spacing(56)]'}`}>
      <Sidebar>{navigation}</Sidebar>
      <main className="flex min-w-0 flex-1 p-2 lg:p-3 lg:ps-0">{children}</main>
    </div>
  );
};
