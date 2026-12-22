'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CirclePlay,
  Package,
  Ticket,
  Handshake,
  UserCircle,
  LifeBuoy,
  Kanban,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  highlight?: boolean;
}

const NAV: NavItem[] = [
  { href: '/area-membri', label: 'Panoramica', Icon: LayoutDashboard },
  { href: '/area-membri/percorsi', label: 'Videocorsi', Icon: CirclePlay },
  { href: '/area-membri/prodotti', label: 'I miei prodotti', Icon: Package },
  { href: '/area-membri/biglietti', label: 'I miei biglietti', Icon: Ticket },
  { href: '/area-membri/partner', label: 'Partner', Icon: Handshake },
  { href: '/area-membri/profilo', label: 'Profilo e sicurezza', Icon: UserCircle },
  { href: '/area-membri/assistenza', label: 'Assistenza', Icon: LifeBuoy },
];

function scrollToTop() {
  if (typeof window === 'undefined') return;
  const prev = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  requestAnimationFrame(() => {
    document.documentElement.style.scrollBehavior = prev;
  });
}

export default function MemberNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  // L'area membri deve aprirsi sempre dall'inizio della pagina.
  // Il reset viene saltato quando è presente un anchor esplicito (es. #research-club).
  useEffect(() => {
    if (window.location.hash) return;
    scrollToTop();
  }, [pathname]);

  const items: NavItem[] = isAdmin
    ? [...NAV, { href: '/admin', label: 'Gestione contenuti', Icon: Kanban, highlight: true }]
    : NAV;

  return (
    <nav
      aria-label="Area membri - Navigazione"
      className="flex flex-wrap gap-1.5 sm:gap-2"
    >
      {items.map(({ href, label, Icon, highlight }) => (
        <Link
          key={href}
          href={href}
          onClick={() => {
            if (pathname === href) scrollToTop();
          }}
          className={
            highlight
              ? 'inline-flex items-center gap-2 rounded-xl border border-av-green-deep/60 bg-av-green/10 px-3 py-2 text-sm font-semibold text-av-green transition-colors hover:bg-av-green/15 hover:text-white'
              : 'inline-flex items-center gap-2 rounded-xl border border-av-line bg-av-bg-2/50 px-3 py-2 text-sm font-medium text-av-muted transition-colors hover:border-av-green-deep/50 hover:text-white'
          }
        >
          <Icon
            className={`h-4 w-4 flex-none ${highlight ? '' : 'text-av-green'}`}
          />
          <span className="whitespace-nowrap">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
