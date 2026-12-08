"use client";

import React from "react";

import { DitherHorizon } from "@/components/ui/dither-horizon";

const WORD = "DALECE";

function Letters() {
  return WORD.split("").map((letter, i) => (
    <span key={i} className="hero-letter" style={{ "--i": i } as React.CSSProperties}>
      {letter}
    </span>
  ));
}

export function DaleceSite() {
  return (
    <main className="relative min-h-dvh overflow-x-clip">
      <section id="top" aria-label="Dalece" className="relative h-[var(--frame-h)]">
        {/* Obraz na cały ekran; z lewej (na telefonie od dołu) rozpada się w papier */}
        <DitherHorizon
          className="absolute inset-0"
          cell={8}
          fineCell={3}
          lensRadius={130}
        />

        {/* Napis: zaczyna się na papierze (czarny) i wchodzi w obraz (jasny, z twardym cieniem) */}
        <h1
          aria-label="Dalece"
          className="hero-word pointer-events-none absolute left-[4vw] z-10 select-none lg:left-[1.6vw]"
          style={{ top: "var(--horizon-y)" }}
        >
          <span aria-hidden="true" className="hero-word-ink">
            <Letters />
          </span>
          <span aria-hidden="true" className="hero-word-paper">
            <Letters />
          </span>
        </h1>

        {/* Zdanie pod horyzontem */}
        <div className="pointer-events-none absolute bottom-10 left-0 px-5 sm:px-8 lg:top-[calc(var(--horizon-y)+2.2rem)] lg:bottom-auto lg:w-[25vw] lg:px-[1.6vw]">
          <p
            className="fade-up font-display text-3xl leading-[1.05] font-semibold tracking-tight lg:text-[clamp(1.35rem,1.9vw,2.4rem)]"
            style={{ "--d": "1.1s" } as React.CSSProperties}
          >
            Poza horyzont.
          </p>
        </div>
      </section>
    </main>
  );
}
