// Taxas (docs/metricas.md §2). Denominador < 5 = "poucos dados".

import { contar, type Evento } from "./funil.ts";

export const MIN_DENOMINADOR = 5;

export type Taxa = { valor: number | null; num: number; den: number; poucosDados: boolean };

export function taxa(num: number, den: number): Taxa {
  if (den <= 0) return { valor: null, num, den, poucosDados: true };
  return { valor: num / den, num, den, poucosDados: den < MIN_DENOMINADOR };
}

/** Todas as taxas do funil para um conjunto de eventos (já filtrado pelo período). */
export function taxasDoFunil(ev: Evento[]) {
  const at = contar(ev, "ativacao"), re = contar(ev, "resposta"), ag = contar(ev, "agendada");
  const fe = contar(ev, "feita"), ns = contar(ev, "noshow");
  const ga = contar(ev, "ganho"), gaReuniao = contar(ev, "ganho", (e) => !!e.viaReuniao), pe = contar(ev, "perda");
  return {
    resposta: taxa(re, at),
    ativacaoAgendada: taxa(ag, at), // pedido do Luís em 08/12/2026: ativação → reunião marcada direto
    agendamento: taxa(ag, re),
    showRate: taxa(fe, fe + ns),
    fechamento: taxa(gaReuniao, fe),
    ganhoVsPerda: taxa(ga, ga + pe),
  };
}
