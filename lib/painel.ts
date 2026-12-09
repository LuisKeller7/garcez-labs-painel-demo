// Monta tudo o que as telas mostram, a partir das linhas do banco. Função pura (sem banco), testável.
// As contas em si ficam em lib/metricas/ (docs/metricas.md).

import { medianaDiasAteFechar, diasAteFechar, tempoEmNegociacao } from "./metricas/ciclo.ts";
import { diaLocal, diasEntre, diasDoMes, diasUteis, indiceDiaUtil, mesDe, nomeDoMes, periodos, proximoMes, rotuloMes } from "./metricas/datas.ts";
import { porEstrategia, partesDaOrigem, type LinhaEstrategia } from "./metricas/estrategias.ts";
import { contar, dataDoGanho, eventosDoMes, valorArr, type Evento } from "./metricas/funil.ts";
import { ABERTAS, ETAPA } from "./metricas/hubspot.ts";
import { ANO_INICIO_RECALCULO, PRODUTOS_DASH, contaNaMeta, arrMetaPorMes, diasNoRitmo, mesesDoAno, metaAjustada, metaDoMes, resumoMeta, ritmoDoMes } from "./metricas/meta.ts";
import { incompletos, type Incompleto } from "./metricas/pendencias.ts";
import { eventosDoPeriodo, seriePorDiaUtil, somaIndices } from "./metricas/serie.ts";
import { taxasDoFunil } from "./metricas/taxas.ts";
import type { Ativacao, Config, Dono, Etapa, Investimento, Lead, Meta, Negocio, Usuario } from "./metricas/tipos.ts";
import { ddmm, rotuloCanal } from "./formato.ts";

export type Dados = {
  negocios: Negocio[];
  leads: Lead[];
  ativacoes: Ativacao[];
  metas: Meta[];
  investimentos: Investimento[];
  etapas: Etapa[];
  donos: Dono[];
  usuarios: Usuario[];
  config: Config;
  ultimoSync: { terminado_em: string | null; status: string | null; erro: string | null } | null;
  ultimoSyncOk: string | null;
};

export type Chave = "arr" | "ga" | "fe" | "at";

export type GanhoDTO = {
  id: number; nome: string; produto: string; valor: number; i: number; closer: string; estrategia: string; dias: number | null;
};

export type PeriodoDTO = {
  totais: Record<"arr" | "arrMeta" | "ga" | "fe" | "at" | "re" | "ag" | "ns" | "pe", number>;
  taxas: ReturnType<typeof taxasDoFunil>;
  estrategias: LinhaEstrategia[];
  closers: { nome: string; produto: string; feitas: number; noshows: number; ganhos: number; arr: number }[];
  ativacoes: { pessoa: string; canal: string; qtd: number }[];
  respostas: { pessoa: string; qtd: number }[];
  medianaCiclo: number | null;
};

/** Nome curto de um owner do HubSpot: o nome em `usuarios`, senão o do HubSpot. */
export function nomeDoOwner(id: number | null | undefined, usuarios: Usuario[], donos: Dono[]): string {
  if (id == null) return "Sem dono";
  return usuarios.find((u) => u.owner_id === id)?.nome ?? donos.find((d) => d.owner_id === id)?.nome ?? `Owner ${id}`;
}

export function statusDoSync(d: Dados, agora: Date) {
  const ok = d.ultimoSyncOk;
  const erro = d.ultimoSync?.status === "erro";
  const velho = !ok || agora.getTime() - new Date(ok).getTime() > 60 * 60 * 1000;
  return { quando: ok, estado: erro ? ("erro" as const) : velho ? ("velho" as const) : ("ok" as const) };
}

/** Mês já fechado, o atual ou um futuro, em relação a hoje. */
export const estadoDoMes = (mes: string, mesAtual: string) => (mes < mesAtual ? "fechado" : mes > mesAtual ? "futuro" : "atual") as "fechado" | "atual" | "futuro";

/** "Hoje" para as contas de um mês: último dia se já fechou; véspera do dia 1 se ainda não começou. */
export function hojeDoMes(mes: string, hojeReal: string) {
  const mesAtual = mesDe(hojeReal);
  if (mes < mesAtual) { const ds = diasDoMes(mes); return ds[ds.length - 1]; }
  if (mes > mesAtual) return `${mes}-00`;
  return hojeReal;
}

const ehGanho = (n: Negocio) => n.etapa_id === ETAPA.ganho;

/** Meta (recalculada) de um mês, a partir dos ganhos do ano. */
export function metaRecalculada(d: Dados, mes: string, mesAtual: string) {
  return metaAjustada(mes, mesAtual, d.metas, arrMetaPorMes(d.negocios, Number(mes.slice(0, 4)), ehGanho, dataDoGanho));
}

/** `hojeReal` = o dia de hoje em São Paulo; `mes` = o mês escolhido no seletor. */
export function montarPainel(d: Dados, mes: string, hojeReal: string, agora: Date) {
  const mesAtual = mesDe(hojeReal);
  const hoje = hojeDoMes(mes, hojeReal);
  const estado = estadoDoMes(mes, mesAtual);
  const metaMes = metaRecalculada(d, mes, mesAtual);
  const uteis = diasUteis(mes);
  const ev = eventosDoMes(mes, d);
  const nome = (id: number | null | undefined) => nomeDoOwner(id, d.usuarios, d.donos);
  const nomeEmail = (email?: string) => d.usuarios.find((u) => u.email.toLowerCase() === email)?.nome ?? email ?? "?";

  // Até qual dia útil já existe (hoje ou o último útil antes de hoje). Mês passado = todos.
  const hojeIdx = uteis.filter((x) => x <= hoje).length - 1;
  const ate = (ix: number[]) => ix.filter((i) => i <= hojeIdx);
  const rng = (ix: number[]) => {
    if (!ix.length) return "";
    const a = uteis[ix[0]], b = uteis[ix[ix.length - 1]];
    return `${a.slice(8, 10)}–${ddmm(b)}`;
  };
  // só os dias úteis até hoje; semanas que ainda não começaram não aparecem
  const pers = periodos(mes)
    .map((p) => { const indices = ate(p.indices); return { ...p, indices, intervalo: rng(indices) || p.intervalo }; })
    .filter((p) => p.indices.length > 0 || p.k === "mes");

  const ehMeta = (e: Evento) => contaNaMeta(e.produto);
  const serie = {
    arr: seriePorDiaUtil(ev, "ganho", uteis, "valor"),
    arrMeta: seriePorDiaUtil(ev, "ganho", uteis, "valor", ehMeta),
    ga: seriePorDiaUtil(ev, "ganho", uteis),
    fe: seriePorDiaUtil(ev, "feita", uteis),
    at: seriePorDiaUtil(ev, "ativacao", uteis),
    re: seriePorDiaUtil(ev, "resposta", uteis),
    ag: seriePorDiaUtil(ev, "agendada", uteis),
    ns: seriePorDiaUtil(ev, "noshow", uteis),
    pe: seriePorDiaUtil(ev, "perda", uteis),
  };

  const negPorId = new Map(d.negocios.map((n) => [n.id, n]));

  const porPeriodo: Record<string, PeriodoDTO> = {};
  for (const p of pers) {
    const evp = eventosDoPeriodo(ev, uteis, p.indices);
    const dias = new Set(p.indices.map((i) => uteis[i]));
    // dias de fim de semana caem no dia útil anterior: incluí-los para contar leads criados
    for (const e of evp) dias.add(e.dia);
    const totais = Object.fromEntries(
      (Object.keys(serie) as (keyof typeof serie)[]).map((k) => [k, somaIndices(serie[k], p.indices)]),
    ) as PeriodoDTO["totais"];

    const owners = new Set(evp.filter((e) => ["feita", "noshow", "ganho"].includes(e.tipo)).map((e) => e.dono ?? -1));
    for (const u of d.usuarios) if (u.papel === "closer" && u.owner_id != null) owners.add(u.owner_id);
    const closers = [...owners].map((o) => {
      const f = (e: Evento) => (e.dono ?? -1) === o;
      const prods = evp.filter((e) => f(e) && e.produto && (e.tipo === "ganho" || e.tipo === "feita")).map((e) => e.produto!);
      const freq = prods.reduce<Record<string, number>>((a, x) => ((a[x] = (a[x] ?? 0) + 1), a), {});
      const produto = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      return {
        nome: nome(o === -1 ? null : o), produto,
        feitas: contar(evp, "feita", f), noshows: contar(evp, "noshow", f),
        ganhos: contar(evp, "ganho", f),
        arr: evp.filter((e) => e.tipo === "ganho" && f(e)).reduce((s, e) => s + (e.valor ?? 0), 0),
      };
    }).sort((a, b) => b.arr - a.arr || b.feitas - a.feitas);

    const at = new Map<string, number>();
    for (const e of evp) if (e.tipo === "ativacao") {
      const k = `${nomeEmail(e.pessoa)}\u0000${rotuloCanal(e.canal!)}`;
      at.set(k, (at.get(k) ?? 0) + e.quantidade);
    }
    const re = new Map<string, number>();
    for (const e of evp) if (e.tipo === "resposta") re.set(nome(e.dono), (re.get(nome(e.dono)) ?? 0) + 1);

    const ganhosNeg = evp.filter((e) => e.tipo === "ganho").map((e) => negPorId.get(e.negocioId!)!).filter(Boolean);
    porPeriodo[p.k] = {
      totais,
      taxas: taxasDoFunil(evp),
      estrategias: porEstrategia({ mes, ev: evp, leads: d.leads, investimentos: d.investimentos, diasDoPeriodo: p.k === "mes" ? undefined : dias }),
      closers,
      ativacoes: [...at].map(([k, qtd]) => { const [pessoa, canal] = k.split("\u0000"); return { pessoa, canal, qtd }; }).sort((a, b) => b.qtd - a.qtd),
      respostas: [...re].map(([pessoa, qtd]) => ({ pessoa, qtd })).sort((a, b) => b.qtd - a.qtd),
      medianaCiclo: medianaDiasAteFechar(ganhosNeg),
    };
  }

  const ganhos: GanhoDTO[] = ev
    .filter((e) => e.tipo === "ganho")
    .map((e) => {
      const n = negPorId.get(e.negocioId!)!;
      const est = e.estrategia ?? "";
      return {
        id: n.id, nome: n.nome ?? `Negócio ${n.id}`, produto: n.produto ?? "Sem produto", valor: e.valor ?? 0,
        i: indiceDiaUtil(e.dia, uteis), closer: nome(n.owner_id),
        estrategia: est.startsWith("Sem origem") ? est : partesDaOrigem(est).nome,
        dias: diasAteFechar(n),
      };
    })
    .sort((a, b) => a.i - b.i || b.valor - a.valor);

  const meta = resumoMeta({ mes, hoje, ev, metas: d.metas, negocios: d.negocios, etapas: d.etapas, meta: metaMes });
  const prob = new Map(d.etapas.map((e) => [e.etapa_id, e.probabilidade ?? 0]));
  const negociacao = tempoEmNegociacao(d.negocios, agora, d.config.alerta_negociacao_dias).map((t) => {
    const n = negPorId.get(t.id)!;
    return { ...t, nome: t.nome ?? `Negócio ${t.id}`, produto: n.produto ?? "–", valor: n.valor ?? 0, chance: prob.get(ETAPA.negociacao) ?? 0, closer: nome(n.owner_id) };
  });
  const noshows = d.negocios
    .filter((n) => n.etapa_id === ETAPA.noshow)
    .map((n) => { const dia = diaLocal(n.entrou_noshow_em); return { id: n.id, nome: n.nome ?? `Negócio ${n.id}`, closer: nome(n.owner_id), dia, data: dia ? ddmm(dia) : "–" }; })
    .sort((a, b) => (b.dia ?? "").localeCompare(a.dia ?? ""));

  const ganhosDoMes = ev.filter((e) => e.tipo === "ganho").map((e) => negPorId.get(e.negocioId!)!);

  // Tela do produto (pedido do Luís em 08/12/2026): quem fechou no mês e quem está em aberto, com os dados do lead.
  const leadsPorId = new Map(d.leads.map((l) => [l.id, l]));
  const etapaNome = new Map(d.etapas.map((e) => [e.etapa_id, e.nome]));
  const infoLead = (n: Negocio) => {
    const l = n.lead_id != null ? leadsPorId.get(n.lead_id) : undefined;
    const origem = l?.origem ? partesDaOrigem(l.origem).nome : l ? "Sem origem" : n.fonte ? `Sem lead · fonte: ${n.fonte}` : "Sem lead";
    return { lead: l?.nome ?? null, prospectou: l ? nome(l.owner_id) : null, origem };
  };
  const entrouNaEtapa = (n: Negocio) =>
    n.etapa_id === ETAPA.negociacao ? n.entrou_negociacao_em : n.etapa_id === ETAPA.noshow ? n.entrou_noshow_em : n.entrou_agendada_em;
  const ordemEtapa = [ETAPA.negociacao, ETAPA.agendada, ETAPA.noshow];
  // Em relacionamento (etapa "Manter Relacionamento"): base fora da negociação, para reativar depois.
  const emRelacionamento = d.negocios.filter((n) => n.etapa_id === ETAPA.relacionamento).map((n) => {
    const prox = diaLocal(n.proxima_atividade_em);
    return { id: n.id, nome: n.nome ?? `Negócio ${n.id}`, produto: n.produto ?? "Sem produto", valor: valorArr(n), closer: nome(n.owner_id), proxima: prox ? ddmm(prox) : null, ...infoLead(n) };
  }).sort((a, b) => b.valor - a.valor);
  const relacionamento = { total: emRelacionamento.length, valor: emRelacionamento.reduce((s, x) => s + x.valor, 0), lista: emRelacionamento };

  const produtos = Object.fromEntries(PRODUTOS_DASH.map((pr) => [pr, {
    relacionamento: emRelacionamento.filter((x) => x.produto === pr),
    fechados: ev.filter((e) => e.tipo === "ganho" && e.produto === pr).map((e) => {
      const n = negPorId.get(e.negocioId!)!;
      return { id: n.id, nome: n.nome ?? `Negócio ${n.id}`, valor: e.valor ?? 0, data: ddmm(e.dia), closer: nome(n.owner_id), dias: diasAteFechar(n), ...infoLead(n) };
    }).sort((a, b) => b.data.localeCompare(a.data)),
    abertos: d.negocios.filter((n) => n.etapa_id != null && ABERTAS.includes(n.etapa_id) && n.produto === pr).map((n) => {
      const entrou = entrouNaEtapa(n), prox = diaLocal(n.proxima_atividade_em), fech = diaLocal(n.fechamento_em);
      return {
        id: n.id, nome: n.nome ?? `Negócio ${n.id}`, valor: valorArr(n), etapaId: n.etapa_id!, etapa: etapaNome.get(n.etapa_id!) ?? "–",
        chance: prob.get(n.etapa_id!) ?? 0, closer: nome(n.owner_id),
        diasNaEtapa: entrou ? Math.max(0, Math.floor(diasEntre(entrou, agora))) : null,
        proxima: prox ? ddmm(prox) : null, semProxima: !n.proxima_atividade_em || new Date(n.proxima_atividade_em) < agora,
        fechamentoPrevisto: fech ? ddmm(fech) : null, ...infoLead(n),
      };
    }).sort((a, b) => ordemEtapa.indexOf(a.etapaId as never) - ordemEtapa.indexOf(b.etapaId as never) || b.valor - a.valor),
  }])) as Record<(typeof PRODUTOS_DASH)[number], {
    relacionamento: typeof emRelacionamento;
    fechados: { id: number; nome: string; valor: number; data: string; closer: string; dias: number | null; lead: string | null; prospectou: string | null; origem: string }[];
    abertos: { id: number; nome: string; valor: number; etapaId: string; etapa: string; chance: number; closer: string; diasNaEtapa: number | null; proxima: string | null; semProxima: boolean; fechamentoPrevisto: string | null; lead: string | null; prospectou: string | null; origem: string }[];
  }>;

  return {
    mes,
    mesAtual,
    estado,
    metaBase: metaMes.base,
    metaRecalculada: metaMes.recalculada,
    rotuloMes: rotuloMes(mes),
    hoje,
    dias: uteis.map(ddmm),
    hojeIdx,
    periodos: pers,
    serie,
    porPeriodo,
    ganhos,
    meta,
    ritmo: diasNoRitmo(serie.arrMeta, meta.meta.total, hojeIdx + 1),
    ritmoHoje: ritmoDoMes(meta.arrMeta, meta.meta.total, meta.diasUteisPassados, meta.diasUteis),
    negociacao,
    noshows,
    incompletos: incompletos(ganhosDoMes) as Incompleto[],
    produtos,
    relacionamento,
    sync: statusDoSync(d, agora),
    config: d.config,
  };
}

export type Painel = ReturnType<typeof montarPainel>;

// ===== Visão do ano (docs/metricas.md §3.1) =====

export function montarAno(d: Dados, ano: number, hojeReal: string, agora: Date) {
  const mesAtual = mesDe(hojeReal);
  const arr = arrMetaPorMes(d.negocios, ano, ehGanho, dataDoGanho);
  const contratos: Record<string, number> = Object.fromEntries(mesesDoAno(ano).map((m) => [m, 0]));
  for (const n of d.negocios) {
    if (!ehGanho(n) || !contaNaMeta(n.produto)) continue;
    const dia = diaLocal(dataDoGanho(n));
    if (dia && dia.startsWith(`${ano}-`)) contratos[mesDe(dia)] += 1;
  }
  const meses = mesesDoAno(ano).map((m) => {
    const meta = metaAjustada(m, mesAtual, d.metas, arr);
    return { mes: m, nome: nomeDoMes(m), estado: estadoDoMes(m, mesAtual), base: metaDoMes(m, d.metas).total, meta: meta.total, recalculada: meta.recalculada, vendido: arr[m] ?? 0, contratos: contratos[m] ?? 0 };
  });
  const metaAno = meses.reduce((s, m) => s + m.base, 0);
  const vendido = meses.reduce((s, m) => s + m.vendido, 0);
  const uteisAno = mesesDoAno(ano).flatMap((m) => diasUteis(m));
  const passados = uteisAno.filter((x) => x <= hojeReal).length;
  const ritmo = ritmoDoMes(vendido, metaAno, passados, uteisAno.length);
  const restantes = meses.filter((m) => m.estado !== "fechado").length;
  const falta = Math.max(0, metaAno - vendido);
  return {
    ano,
    rotulo: `${ano}`,
    meses,
    metaAno,
    vendido,
    pct: metaAno ? vendido / metaAno : null,
    falta,
    faltaPorMes: restantes ? falta / restantes : falta,
    mesesRestantes: restantes,
    ritmo,
    previsao: passados ? (vendido / passados) * uteisAno.length : 0,
    comecou: passados > 0,
    sync: statusDoSync(d, agora),
  };
}

export type Ano = ReturnType<typeof montarAno>;

/** Opções do seletor: de dez/2026 até dezembro do ano seguinte ao atual (ou de 2027), e os anos com meta. */
export function opcoesDoSeletor(mesAtual: string) {
  const fimAno = Math.max(Number(mesAtual.slice(0, 4)) + (mesAtual.endsWith("-12") ? 1 : 0), ANO_INICIO_RECALCULO);
  const meses: { v: string; rotulo: string }[] = [];
  for (let m = "2026-12"; m <= `${fimAno}-12`; m = proximoMes(m)) meses.push({ v: m, rotulo: rotuloMes(m) });
  const anos: { v: string; rotulo: string }[] = [];
  for (let a = ANO_INICIO_RECALCULO; a <= fimAno; a++) anos.push({ v: `ano-${a}`, rotulo: `Ano ${a} (meta anual)` });
  return [...meses, ...anos];
}
