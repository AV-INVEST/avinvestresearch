'use client';

import { useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { Mail, Linkedin, Instagram, Cookie, ChevronDown } from 'lucide-react';
import { siteConfig } from '@/config/siteConfig';
import LastUpdatedLabel from '@/components/ui/LastUpdatedLabel';

interface FooterProps {}

const legalLinks = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Cookie Policy', href: '/cookie' },
  { label: 'Termini e condizioni', href: '/termini' },
  { label: 'Regolamento Partner', href: '/partner/termini' },
  { label: 'Disclaimer finanziario', href: '/disclaimer' },
  { label: 'Informazioni legali', href: '/informazioni-legali' },
];

export default function Footer() {
  const navDetailsRef = useRef<HTMLDetailsElement>(null);
  const legalDetailsRef = useRef<HTMLDetailsElement>(null);

  const closeMobileAccordions = () => {
    if (navDetailsRef.current) navDetailsRef.current.open = false;
    if (legalDetailsRef.current) legalDetailsRef.current.open = false;
  };

  const socials: Array<
    | {
        href: string;
        label: string;
        Icon: typeof Linkedin;
        svg?: undefined;
      }
    | {
        href: string;
        label: string;
        Icon?: undefined;
        svg: ReactNode;
      }
  > = [
    {
      href: siteConfig.social.linkedin,
      label: 'LinkedIn (link esterno)',
      Icon: Linkedin,
    },
    {
      href: siteConfig.social.instagram,
      label: 'Instagram (link esterno)',
      Icon: Instagram,
    },
    {
      href: 'https://www.tiktok.com/@av.invest.research',
      label: 'TikTok AV-INVEST Research',
      svg: (
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
          <path d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.148 3.02h.01v3.28a6.76 6.76 0 0 0 3.74 1.16v3.04a9.46 9.46 0 0 1-3.74-.76v6.71A7.42 7.42 0 1 1 7.7 12.97v3.18a4.28 4.28 0 0 0 3 3.89v.01A4.25 4.25 0 0 0 15.61 14V8.5a6.77 6.77 0 0 0 3.77 1.13v-3.05a9.46 9.46 0 0 1-2.78-.76z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className="relative border-t border-av-line bg-av-bg pt-10 pb-28 sm:pb-16 lg:pt-16">
      <div className="container-page">
        <div className="grid gap-y-8 gap-x-10 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col items-center text-center lg:col-span-5 lg:items-start lg:text-left">
            <Link href="/" className="inline-flex items-center gap-2" aria-label="Home">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-lg border border-av-green-deep/60 bg-av-green/10 text-av-green">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path
                    d="M3 17l5-5 4 4 9-10"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="font-display text-base font-semibold tracking-wide text-white sm:text-lg">
                AV-INVEST <span className="text-av-green">RESEARCH</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-av-muted lg:mt-5">
              {siteConfig.description}
            </p>
            <div className="mt-4 flex items-center gap-3 lg:mt-6">
              {socials.map(({ href, label, Icon, svg }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-av-line bg-av-surface/60 text-av-muted transition-colors hover:border-av-green-deep/60 hover:text-av-green"
                  aria-label={label}
                >
                  {Icon ? <Icon className="h-4 w-4" /> : svg}
                </a>
              ))}
            </div>
          </div>

          <div className="hidden lg:col-span-2 lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
              Navigazione
            </p>
            <ul className="mt-5 space-y-3">
              {siteConfig.navigation.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="link-underline text-sm">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/guide" className="link-underline text-sm">Guide</Link>
              </li>
            </ul>
          </div>

          <div className="hidden lg:col-span-2 lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
              Legale
            </p>
            <ul className="mt-5 space-y-3">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="link-underline text-sm">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(new CustomEvent('av:open-cookie-preferences'));
                    }
                  }}
                  data-av-open-cookie-manager
                  className="link-underline inline-flex items-center gap-1.5 text-left text-sm"
                >
                  <Cookie className="h-3.5 w-3.5 text-av-green" />
                  Gestisci cookie
                </button>
              </li>
            </ul>
          </div>

          <div className="hidden lg:col-span-3 lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
              Contatti
            </p>
            <ul className="mt-5 space-y-4 text-sm">
              <li>
                <a
                  href={`mailto:${siteConfig.contactEmail}`}
                  className="inline-flex items-center gap-3 text-av-muted transition-colors hover:text-white break-all"
                >
                  <Mail className="h-4 w-4 flex-none text-av-green" />
                  <span>{siteConfig.contactEmail}</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:hidden">
            <div className="space-y-2.5">
              <details ref={navDetailsRef} className="group overflow-hidden rounded-xl border border-av-line bg-av-surface/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
                    Navigazione
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 flex-none text-av-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul
                  onClick={closeMobileAccordions}
                  className="grid grid-cols-2 gap-x-4 gap-y-2.5 px-4 pb-4"
                >
                  {siteConfig.navigation.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="link-underline text-sm">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link href="/guide" className="link-underline text-sm">Guide</Link>
                  </li>
                </ul>
              </details>

              <details ref={legalDetailsRef} className="group overflow-hidden rounded-xl border border-av-line bg-av-surface/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-av-green">
                    Legale
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 flex-none text-av-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul onClick={closeMobileAccordions} className="grid gap-2.5 px-4 pb-4">
                  {legalLinks.map((link) => (
                    <li key={link.href} className="break-words">
                      <Link href={link.href} className="link-underline text-sm">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('av:open-cookie-preferences'));
                }
              }}
              data-av-open-cookie-manager
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-av-line bg-av-surface/40 px-4 py-3 text-sm font-medium text-av-muted transition-colors hover:border-av-green-deep/60 hover:text-av-green"
            >
              <Cookie className="h-4 w-4 flex-none text-av-green" />
              Gestisci cookie
            </button>

            <div className="mt-4 flex justify-center">
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="inline-flex items-center gap-2 text-sm text-av-muted transition-colors hover:text-white"
              >
                <Mail className="h-4 w-4 flex-none text-av-green" />
                <span className="break-all">{siteConfig.contactEmail}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-av-line pt-6 lg:mt-14 lg:pt-8">
          <p className="max-w-3xl text-xs leading-relaxed text-av-muted sm:text-sm">
            {siteConfig.legal.disclaimer}
          </p>
          <div className="mt-8 flex flex-col items-start justify-between gap-4 text-xs text-av-muted sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {siteConfig.legal.companyName}. Tutti i diritti
              riservati.
            </p>
            <p className="max-w-md text-left sm:text-right">
              <LastUpdatedLabel prefix="Ultimo aggiornamento: " suffix="." />
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
