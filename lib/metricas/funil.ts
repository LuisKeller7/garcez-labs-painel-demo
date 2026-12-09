// Volume do funil (docs/metricas.md §1) como uma lista de eventos com dia local.
// Toda conta por período é "filtra os eventos pelos dias e soma".

import { diaLocal, mesDe } from "./datas.ts";
import { ETAPA } from "./hubspot.ts";
import type { Ativacao, Canal, Lead, Negocio } from "./tipos.ts";

export type TipoEvento = "ativacao" | "resposta" | "agendada" | "feita" | "noshow" | "ganho" | "perda";

export type Evento = {
  tipo: TipoEvento;
  dia: string;
  quantidade: number; // ativações somam a quantidade; o resto é 1
  negocioId?: number;
  leadId?: number;
  pessoa?: string; // e-mail (ativações)
  canal?: Canal; // ativações
  dono?: number | null; // dono do lead (resposta) ou closer (negócio)
  marcador?: number | null; // quem marcou a reunião: dono do lead associado, senão o closer
  produto?: string | null;
  valor?: number; // ganhos: amount em BRL (0 se vazio ou outra moeda)
  viaReuniao?: boolean; // ganhos: passou por Reunião Agendada
  estrategia?: string;
};

/** Estratégia de um lead: a origem. Sem origem = "Sem origem". */
export const estrategiaDoLead = (l: Lead | undefined) => l?.origem?.trim() || "Sem origem";

/** Estratégia de um negócio (§6): origem do lead associado; sem lead, "Sem origem (fonte: …)". */
export function estrategiaDoNegocio(n: Negocio, leads: Map<number, Lead>): string {
  const lead = n.lead_id != null ? leads.get(n.lead_id) : undefined;
  if (lead) return estrategiaDoLead(lead);
  return `Sem origem (fonte: ${n.fonte?.trim() || "vazia"})`;
}

/** Valor que entra no ARR: só BRL (moeda vazia é tratada como BRL); sem valor = 0. */
export const valorArr = (n: Negocio) =>
  n.moeda && n.moeda.toUpperCase() !== "BRL" ? 0 : (n.valor ?? 0);

/** Data que define o ganho: closedate, senão a entrada em Ganho. */
export const dataDoGanho = (n: Negocio) => n.fechamento_em ?? n.entrou_ganho_em;

/** Data da reunião feita: a primeira entre Negociação e Ganho, só se teve Reunião Agendada. */
export function dataDaFeita(n: Negocio): string | null {
  if (!n.entrou_agendada_em) return null;
  const ds = [n.entrou_negociacao_em, n.entrou_ganho_em].filter((x): x is string => !!x);
  if (!ds.length) return null;
  return ds.reduce((a, b) => (new Date(a) <= new Date(b) ? a : b));
}

/** Gera todos os eventos que caem no mês (dia local). */
export function eventosDoMes(
  mes: string,
  dados: { negocios: Negocio[]; leads: Lead[]; ativacoes: Ativacao[] },
): Evento[] {
  const leads = new Map(dados.leads.map((l) => [l.id, l]));
  const ev: Evento[] = [];
  const noMes = (iso: string | null | undefined) => {
    const d = diaLocal(iso);
    return d && mesDe(d) === mes ? d : null;
  };

  for (const a of dados.ativacoes) {
    if (mesDe(a.data) !== mes) continue;
    ev.push({ tipo: "ativacao", dia: a.data, quantidade: a.quantidade, pessoa: a.email.toLowerCase(), canal: a.canal });
  }

  for (const l of dados.leads) {
    const d = noMes(l.entrou_contato_em);
    if (d) ev.push({ tipo: "resposta", dia: d, quantidade: 1, leadId: l.id, dono: l.owner_id, estrategia: estrategiaDoLead(l) });
  }

  for (const n of dados.negocios) {
    const lead = n.lead_id != null ? leads.get(n.lead_id) : undefined;
    const base = {
      quantidade: 1,
      negocioId: n.id,
      dono: n.owner_id,
      marcador: lead?.owner_id ?? n.owner_id,
      produto: n.produto,
      estrategia: estrategiaDoNegocio(n, leads),
    };
    const ag = noMes(n.entrou_agendada_em);
    if (ag) ev.push({ ...base, tipo: "agendada", dia: ag });
    const fe = noMes(dataDaFeita(n));
    if (fe) ev.push({ ...base, tipo: "feita", dia: fe });
    const ns = noMes(n.entrou_noshow_em);
    if (ns) ev.push({ ...base, tipo: "noshow", dia: ns });
    if (n.etapa_id === ETAPA.ganho) {
      const g = noMes(dataDoGanho(n));
      if (g) ev.push({ ...base, tipo: "ganho", dia: g, valor: valorArr(n), viaReuniao: !!n.entrou_agendada_em });
    }
    if (n.etapa_id === ETAPA.perdido) {
      const p = noMes(n.entrou_perdido_em);
      if (p) ev.push({ ...base, tipo: "perda", dia: p });
    }
  }
  return ev;
}

/** Soma de quantidade dos eventos de um tipo (com filtro opcional). */
export const contar = (ev: Evento[], tipo: TipoEvento, filtro: (e: Evento) => boolean = () => true) =>
  ev.reduce((s, e) => (e.tipo === tipo && filtro(e) ? s + e.quantidade : s), 0);

export const somarArr = (ev: Evento[], filtro: (e: Evento) => boolean = () => true) =>
  ev.reduce((s, e) => (e.tipo === "ganho" && filtro(e) ? s + (e.valor ?? 0) : s), 0);
