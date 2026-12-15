'use client';

// A Client Component: it runs in the browser too, because it needs to know the current page.
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const NavLink = ({ href, children }: { href: string; children: React.ReactNode }) => {
  return (
    <Link
      href={href}
      aria-current={usePathname() === href ? 'page' : undefined}
      className="flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-[15px] hover:bg-selected aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:shadow-sm lg:min-h-10"
    >
      {children}
    </Link>
  );
};
