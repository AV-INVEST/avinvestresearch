'use client';

import { useState } from 'react';

interface Props {
  frontSrc: string;
  backSrc: string;
  alt?: string;
  className?: string;
}

/**
 * Biglietto con flip 3D leggero in puro CSS.
 * Un solo stato locale: nessuna animazione continua, nessuna libreria,
 * utilizzabile anche da smartphone con un semplice tocco.
 *
 * Le immagini WebP originali (2046x768) vengono mostrate integralmente:
 * il contenitore usa la loro proporzione reale e le immagini non sono
 * mai ritagliate (nessun object-cover, nessuna cornice).
 */
export default function LiveEventTicketFlip({
  frontSrc,
  backSrc,
  alt = 'Biglietto evento',
  className = '',
}: Props) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className={className}>
      <div className="relative mx-auto w-full max-w-[560px]">
        {/* Glow luminoso elegante, ispirato alla copertina di "Oltre il Grafico". */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-8 -z-10 rounded-[2rem] bg-[radial-gradient(circle_at_50%_50%,rgba(201,169,97,0.22),transparent_65%)] blur-xl"
        />
        <div className="[perspective:1400px]">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            aria-pressed={flipped}
            aria-label={flipped ? 'Mostra il fronte del biglietto' : 'Mostra il retro del biglietto'}
            className="block w-full aspect-[2046/768] rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#C9A961]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-av-bg"
          >
            <div
              className="relative h-full w-full transition-transform duration-500 ease-out motion-reduce:transition-none [transform-style:preserve-3d]"
              style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
            >
              <div className="absolute inset-0 [backface-visibility:hidden]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={frontSrc}
                  alt={`${alt} - fronte`}
                  width={2046}
                  height={768}
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-contain drop-shadow-[0_0_30px_rgba(201,169,97,0.42)]"
                />
              </div>
              <div
                className="absolute inset-0 [backface-visibility:hidden]"
                style={{ transform: 'rotateY(180deg)' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={backSrc}
                  alt={`${alt} - retro`}
                  width={2046}
                  height={768}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain drop-shadow-[0_0_30px_rgba(201,169,97,0.42)]"
                />
              </div>
            </div>
          </button>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-av-muted">Tocca il biglietto per girarlo.</p>
    </div>
  );
}
