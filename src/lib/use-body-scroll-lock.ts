'use client';

import { useEffect } from 'react';

/**
 * Blocco robusto dello scroll di pagina condiviso dai popup di checkout.
 *
 * `document.body.style.overflow = 'hidden'` da solo non è sufficiente su tutti
 * i browser (Safari iOS / Android): la pagina sottostante continua a muoversi,
 * soprattutto ai limiti del contenitore scrollabile interno. Qui usiamo il
 * classico lock compatibile: `position: fixed` sul body con offset pari allo
 * scroll corrente, larghezza compensata per la scrollbar, e ripristino esatto
 * di stile e posizione alla chiusura. Un contatore condiviso evita conflitti
 * quando più overlay richiedono il lock contemporaneamente.
 */

interface SavedBodyStyles {
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
  overflow: string;
  paddingRight: string;
}

let lockCount = 0;
let savedScrollY = 0;
let savedStyles: SavedBodyStyles | null = null;

function applyLock(): void {
  const body = document.body;
  savedScrollY = window.scrollY || window.pageYOffset || 0;
  savedStyles = {
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
    width: body.style.width,
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
  };
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${scrollbarWidth}px`;
  }
}

function removeLock(): void {
  const body = document.body;
  if (savedStyles) {
    body.style.position = savedStyles.position;
    body.style.top = savedStyles.top;
    body.style.left = savedStyles.left;
    body.style.right = savedStyles.right;
    body.style.width = savedStyles.width;
    body.style.overflow = savedStyles.overflow;
    body.style.paddingRight = savedStyles.paddingRight;
    savedStyles = null;
  }
  // Ripristina la posizione originale in modo istantaneo: `scroll-behavior:
  // smooth` sull'html animerebbe lo scroll dall'alto fino alla posizione,
  // quindi lo disattiviamo temporaneamente solo per questo ripristino.
  const html = document.documentElement;
  const previousScrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, savedScrollY);
  html.style.scrollBehavior = previousScrollBehavior;
}

/** Blocca lo scroll della pagina sottostante finché `active` è true. */
export function useBodyScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    lockCount += 1;
    if (lockCount === 1) applyLock();
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) removeLock();
    };
  }, [active]);
}
