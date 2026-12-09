// Estratégias (docs/metricas.md §6): funil e custo por contrato por origem.

import { diaLocal, mesDe } from "./datas.ts";
import { contar, estrategiaDoLead, somarArr, type Evento } from "./funil.ts";
import { taxa } from "./taxas.ts";
import type { Investimento, Lead } from "./tipos.ts";

/** "Outbound | Referido" → { nome: "Referido", tipo: "Outbound" } */
export function partesDaOrigem(origem: string): { nome: string; tipo: string } {
  const i = origem.indexOf("|");
  if (i === -1) return { nome: origem.trim(), tipo: "" };
  return { nome: origem.slice(i + 1).trim(), tipo: origem.slice(0, i).trim() };
}

export type LinhaEstrategia = {
  estrategia: string;
  nome: string;
  tipo: string;
  leads: number;
  respostas: number;
  agendadas: number;
  feitas: number;
  ganhos: number;
  arr: number;
  fechamento: ReturnType<typeof taxa>;
  investimento: number;
  custoPorContrato: number | null;
  ganhosIds: number[];
};

/**
 * Uma linha por estratégia que aparece no mês. `ev` = eventos (já filtrados pelo período),
 * `diasDoPeriodo` = dias locais do período (para contar leads criados).
 */
export function porEstrategia(args: {
  mes: string;
  ev: Evento[];
  leads: Lead[];
  investimentos: Investimento[];
  diasDoPeriodo?: Set<string>;
}): LinhaEstrategia[] {
  const { mes, ev, leads, investimentos, diasDoPeriodo } = args;
  const nomes = new Set<string>();
  const leadsPor = new Map<string, number>();
  for (const l of leads) {
    const d = diaLocal(l.criado_em);
    if (!d || mesDe(d) !== mes || (diasDoPeriodo && !diasDoPeriodo.has(d))) continue;
    const e = estrategiaDoLead(l);
    leadsPor.set(e, (leadsPor.get(e) ?? 0) + 1);
    nomes.add(e);
  }
  for (const e of ev) if (e.estrategia) nomes.add(e.estrategia);
  const inv = investimentos.filter((i) => i.mes.slice(0, 7) === mes);
  for (const i of inv) nomes.add(i.estrategia);

  return [...nomes]
    .map((estrategia) => {
      const f = (e: Evento) => e.estrategia === estrategia;
      const feitas = contar(ev, "feita", f);
      const ganhos = contar(ev, "ganho", f);
      const gaReuniao = contar(ev, "ganho", (e) => f(e) && !!e.viaReuniao);
      const investimento = inv.filter((i) => i.estrategia === estrategia).reduce((s, i) => s + i.valor, 0);
      const semOrigem = estrategia.startsWith("Sem origem");
      const partes = semOrigem ? { nome: estrategia, tipo: "" } : partesDaOrigem(estrategia);
      return {
        estrategia,
        ...partes,
        leads: leadsPor.get(estrategia) ?? 0,
        respostas: contar(ev, "resposta", f),
        agendadas: contar(ev, "agendada", f),
        feitas,
        ganhos,
        arr: somarArr(ev, f),
        fechamento: taxa(gaReuniao, feitas),
        investimento,
        custoPorContrato: ganhos > 0 && investimento > 0 ? investimento / ganhos : null,
        ganhosIds: ev.filter((e) => e.tipo === "ganho" && f(e)).map((e) => e.negocioId!),
      };
    })
    .sort((a, b) => b.arr - a.arr || b.agendadas - a.agendadas || b.leads - a.leads);
}
