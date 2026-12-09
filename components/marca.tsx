"use client";
// Marca da demonstração: Garcez Labs. Empresa, produtos, pessoas e números fictícios; sem links para CRM.

import { createContext, use } from "react";

export type Marca = { demo: boolean; base: string; time: string; nomes: Record<string, string> };

const DEMO: Marca = {
  demo: true,
  base: "",
  time: "Time Comercial",
  nomes: { A3: "Mentoria Premium", "Agency Club": "Clube de Agências", "Mentoria Brain": "Imersão Executiva", Conselho: "Conselho" },
};

const Ctx = createContext<Marca>(DEMO);
export const useMarca = () => use(Ctx);
export const nomeDe = (m: Marca, p: string | null | undefined) => (p ? m.nomes[p] ?? p : "Sem produto");

/** Monograma "G" da Garcez Labs. */
export function Logo({ largura = 40 }: { largura?: number }) {
  return (
    <svg width={largura} height={largura} viewBox="0 0 40 40" aria-hidden="true" style={{ display: "block" }}>
      <defs><linearGradient id="glG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5C77E" /><stop offset="1" stopColor="#c084fc" /></linearGradient></defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="rgba(255,255,255,.06)" stroke="url(#glG)" strokeWidth="1.5" />
      <path d="M27.5 14.2 A9.5 9.5 0 1 0 29.5 21 H21" fill="none" stroke="url(#glG)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const nomeMarca = () => "GARCEZ LABS";
