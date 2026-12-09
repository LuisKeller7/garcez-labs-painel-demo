// Séries "por dia útil" para os gráficos e somas por período.

import { indiceDiaUtil } from "./datas.ts";
import type { Evento, TipoEvento } from "./funil.ts";

/** Soma por dia útil (fim de semana cai na sexta anterior). `campo` "valor" soma o ARR. */
export function seriePorDiaUtil(
  ev: Evento[],
  tipo: TipoEvento,
  uteis: string[],
  campo: "quantidade" | "valor" = "quantidade",
  filtro: (e: Evento) => boolean = () => true,
): number[] {
  const s = new Array(uteis.length).fill(0);
  for (const e of ev) {
    if (e.tipo !== tipo || !filtro(e)) continue;
    const i = indiceDiaUtil(e.dia, uteis);
    if (i >= 0) s[i] += campo === "valor" ? (e.valor ?? 0) : e.quantidade;
  }
  return s;
}

/** Eventos cujo dia útil de referência está entre os índices do período. */
export function eventosDoPeriodo(ev: Evento[], uteis: string[], indices: number[]): Evento[] {
  const ok = new Set(indices);
  return ev.filter((e) => ok.has(indiceDiaUtil(e.dia, uteis)));
}

export const somaIndices = (serie: number[], indices: number[]) => indices.reduce((s, i) => s + (serie[i] ?? 0), 0);
