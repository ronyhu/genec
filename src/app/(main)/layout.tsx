import { AppFrame } from '@/components/app-frame';
import { MainNavigation } from '@/components/main-navigation';

// "(main)" is a route group: it gives these pages a shared layout without appearing in the address.
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <AppFrame navigation={<MainNavigation />}>{children}</AppFrame>;
}
