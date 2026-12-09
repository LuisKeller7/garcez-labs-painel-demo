// Ciclo (docs/metricas.md §5).

import { diasEntre } from "./datas.ts";
import { dataDoGanho } from "./funil.ts";
import { ETAPA } from "./hubspot.ts";
import type { Negocio } from "./tipos.ts";

export function mediana(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Dias até fechar = closedate − entrada em Reunião Agendada (só ganhos que passaram por reunião). */
export function diasAteFechar(n: Negocio): number | null {
  const fim = dataDoGanho(n);
  if (!n.entrou_agendada_em || !fim) return null;
  return Math.max(0, Math.round(diasEntre(n.entrou_agendada_em, fim)));
}

export const medianaDiasAteFechar = (ganhos: Negocio[]) =>
  mediana(ganhos.map(diasAteFechar).filter((x): x is number => x != null));

/** Abertos em Negociação com os dias parados e o alerta (> limite). */
export function tempoEmNegociacao(negocios: Negocio[], agora: Date, limiteDias: number) {
  return negocios
    .filter((n) => n.etapa_id === ETAPA.negociacao && n.entrou_negociacao_em)
    .map((n) => {
      const dias = Math.floor(diasEntre(n.entrou_negociacao_em!, agora));
      return { id: n.id, nome: n.nome, owner_id: n.owner_id, dias, alerta: dias > limiteDias };
    })
    .sort((a, b) => b.dias - a.dias);
}
