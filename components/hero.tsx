"use client";

import { DitherHorizon } from "@/components/dither-horizon";

export function Hero() {
  return (
    <section id="top" aria-labelledby="top-tytul" className="relative h-[var(--frame-h)]">
      {/* Nazwa jest na fladze statku pod lupą; nagłówek zostaje dla czytników ekranu i wyszukiwarek. */}
      <h1 id="top-tytul" className="sr-only">
        Dalece
      </h1>
      <DitherHorizon className="absolute inset-0" cell={8} fineCell={3} lensRadius={150} />
    </section>
  );
}
