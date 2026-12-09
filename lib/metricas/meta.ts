// Dinheiro, meta e previsão (docs/metricas.md §3 e §4).

import { diaLocal, diasUteis, diasUteisPassados, diasUteisRestantes, inicioDoMes, mesDe } from "./datas.ts";
import { somarArr, valorArr, type Evento } from "./funil.ts";
import { ABERTAS } from "./hubspot.ts";
import type { Etapa, Meta, Negocio } from "./tipos.ts";

export const PRODUTOS_META = ["A3", "Agency Club"] as const;
export type ProdutoMeta = (typeof PRODUTOS_META)[number];

export const PRECO_TABELA: Record<ProdutoMeta, number> = { A3: 60_000, "Agency Club": 40_000 };

/** Meta padrão quando o mês não tem linha em `metas` (decisão C, 07/12/2026). */
export const META_PADRAO: Record<ProdutoMeta, { contratos: number; valor: number }> = {
  A3: { contratos: 8, valor: 480_000 },
  "Agency Club": { contratos: 13, valor: 520_000 },
};

/** "A3" e "Agency Club" exatos; qualquer outro (inclusive combinado "A3;JBClub" ou vazio) = outros. */
export const produtoDaMeta = (p: string | null | undefined): ProdutoMeta | "outros" =>
  p === "A3" || p === "Agency Club" ? p : "outros";

/**
 * Produtos que aparecem no painel e SOMAM no vendido para a meta geral (R$ 1 mi), mas sem meta própria
 * (pedido do Luís em 08/12/2026). Valores exatos do campo Produto do HubSpot.
 */
export const PRODUTOS_EXTRAS = ["Mentoria Brain", "Conselho"] as const;
export type ProdutoExtra = (typeof PRODUTOS_EXTRAS)[number];
export const PRODUTOS_DASH = [...PRODUTOS_META, ...PRODUTOS_EXTRAS] as const;
export type ProdutoDash = (typeof PRODUTOS_DASH)[number];
export const NOME_PRODUTO: Record<ProdutoDash, string> = { A3: "A3", "Agency Club": "Agency Club", "Mentoria Brain": "Brain", Conselho: "Conselho" };

/** Produto do painel (A3, Agency Club, Brain, Conselho) ou "outros" (não soma na meta geral). */
export const produtoDoDash = (p: string | null | undefined): ProdutoDash | "outros" =>
  (PRODUTOS_DASH as readonly string[]).includes(p ?? "") ? (p as ProdutoDash) : "outros";

/** Soma no vendido para a meta geral do mês (R$ 1 mi)? */
export const contaNaMeta = (p: string | null | undefined) => produtoDoDash(p) !== "outros";

export function metaDoMes(mes: string, metas: Meta[]) {
  const linhas = metas.filter((m) => m.mes.slice(0, 10) === inicioDoMes(mes));
  const padrao = linhas.length === 0;
  const por = Object.fromEntries(
    PRODUTOS_META.map((p) => {
      const l = linhas.find((m) => m.produto === p);
      return [p, l ? { contratos: l.contratos, valor: l.valor } : padrao ? META_PADRAO[p] : { contratos: 0, valor: 0 }];
    }),
  ) as Record<ProdutoMeta, { contratos: number; valor: number }>;
  const total = PRODUTOS_META.reduce((s, p) => s + por[p].valor, 0);
  const contratos = PRODUTOS_META.reduce((s, p) => s + por[p].contratos, 0);
  return { padrao, porProduto: por, total, contratos };
}

export type MetaDoMes = ReturnType<typeof metaDoMes>;

/** Resumo da meta do mês. `ev` = eventos do mês inteiro. */
export function resumoMeta(args: {
  mes: string;
  hoje: string;
  ev: Evento[];
  metas: Meta[];
  negocios: Negocio[];
  etapas: Etapa[];
  /** Meta já recalculada (metaAjustada); sem ela, usa a meta base do mês. */
  meta?: MetaDoMes;
}) {
  const { mes, hoje, ev, metas, negocios, etapas } = args;
  const meta = args.meta ?? metaDoMes(mes, metas);

  const produtos = Object.fromEntries(
    PRODUTOS_DASH.map((p) => {
      const gs = ev.filter((e) => e.tipo === "ganho" && produtoDoDash(e.produto) === p);
      const arr = gs.reduce((s, e) => s + (e.valor ?? 0), 0);
      const ticketReal = gs.length ? arr / gs.length : null;
      const temMeta = p === "A3" || p === "Agency Club";
      const preco = temMeta ? PRECO_TABELA[p] : 0;
      const ticketConta = ticketReal ?? preco;
      const metaP = temMeta ? meta.porProduto[p] : { valor: 0, contratos: 0 };
      const faltaValor = Math.max(0, metaP.valor - arr);
      return [p, {
        contratos: gs.length,
        arr,
        ticketReal,
        precoTabela: preco,
        metaContratos: metaP.contratos,
        metaValor: metaP.valor,
        contratosFaltam: temMeta && ticketConta > 0 ? Math.ceil(faltaValor / ticketConta) : 0,
      }];
    }),
  ) as Record<ProdutoDash, {
    contratos: number; arr: number; ticketReal: number | null; precoTabela: number;
    metaContratos: number; metaValor: number; contratosFaltam: number;
  }>;

  // ARR que conta para a meta geral: A3 + Agency Club + Brain + Conselho (os dois últimos sem meta própria)
  const arrMeta = PRODUTOS_DASH.reduce((s, p) => s + produtos[p].arr, 0);
  const arrOutros = somarArr(ev, (e) => !contaNaMeta(e.produto));
  const arrTotal = arrMeta + arrOutros;
  const contratosOutros = ev.filter((e) => e.tipo === "ganho" && !contaNaMeta(e.produto)).length;

  const du = diasUteis(mes).length;
  const passados = diasUteisPassados(mes, hoje);
  const restantes = diasUteisRestantes(mes, hoje);
  const falta = Math.max(0, meta.total - arrMeta);

  // Previsão 1: ritmo (o ARR da meta, sem "outros", que não soma na meta)
  const ritmo = passados > 0 ? (arrMeta / passados) * du : 0;

  // Previsão 2: pipeline ponderado (abertos com closedate no mês × probabilidade da etapa)
  const prob = new Map(etapas.filter((e) => e.objeto === "negocio").map((e) => [e.etapa_id, e.probabilidade ?? 0]));
  const abertos = negocios.filter((n) => {
    if (!n.etapa_id || !ABERTAS.includes(n.etapa_id)) return false;
    if (!contaNaMeta(n.produto)) return false;
    const d = diaLocal(n.fechamento_em);
    return !!d && mesDe(d) === mes;
  });
  const ponderado = arrMeta + abertos.reduce((s, n) => s + valorArr(n) * (prob.get(n.etapa_id!) ?? 0), 0);

  return {
    meta,
    produtos,
    arrMeta,
    arrOutros,
    arrTotal,
    contratosOutros,
    pctMeta: meta.total > 0 ? arrMeta / meta.total : null,
    falta,
    faltaPorDiaUtil: restantes > 0 ? falta / restantes : falta,
    diasUteis: du,
    diasUteisPassados: passados,
    diasUteisRestantes: restantes,
    previsaoRitmo: ritmo,
    previsaoPipeline: ponderado,
    abertos: abertos.map((n) => ({ id: n.id, nome: n.nome, produto: n.produto, valor: valorArr(n), etapa_id: n.etapa_id!, probabilidade: prob.get(n.etapa_id!) ?? 0 })),
  };
}

/** Dias no ritmo: ARR acumulado (da meta) ≥ meta proporcional do dia, para cada dia útil até hoje. */
export function diasNoRitmo(arrPorDiaUtil: number[], metaTotal: number, ate: number): boolean[] {
  const du = arrPorDiaUtil.length;
  let acc = 0;
  return arrPorDiaUtil.slice(0, ate).map((v, i) => {
    acc += v;
    return du > 0 && acc >= (metaTotal * (i + 1)) / du;
  });
}

/**
 * Ritmo do mês (placar): onde deveríamos estar hoje = meta × dias úteis passados ÷ dias úteis do mês
 * (mesma regra de "Dias no ritmo"). No ritmo = ARR da meta ≥ esperado.
 */
export function ritmoDoMes(arrMeta: number, metaTotal: number, passados: number, diasUteis: number) {
  const esperado = diasUteis > 0 ? (metaTotal * passados) / diasUteis : 0;
  return { esperado, diferenca: arrMeta - esperado, noRitmo: arrMeta >= esperado };
}

// ===== Meta do ano e recálculo (docs/metricas.md §3.1; decisões do Luís em 07/12/2026) =====

/** O recálculo vale a partir deste ano (2026 não teve metas no sistema). */
export const ANO_INICIO_RECALCULO = 2027;

export const mesesDoAno = (ano: number) => Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);

/** ARR que conta para a meta geral (A3, Agency Club, Brain, Conselho; BRL), por mês local de ganho, para um ano. */
export function arrMetaPorMes(negocios: Negocio[], ano: number, ehGanho: (n: Negocio) => boolean, dataGanho: (n: Negocio) => string | null) {
  const out: Record<string, number> = Object.fromEntries(mesesDoAno(ano).map((m) => [m, 0]));
  for (const n of negocios) {
    if (!ehGanho(n) || !contaNaMeta(n.produto)) continue;
    const d = diaLocal(dataGanho(n));
    if (d && d.startsWith(`${ano}-`)) out[mesDe(d)] += valorArr(n);
  }
  return out;
}

/**
 * Meta recalculada do mês. Regras:
 * - Base de cada mês = meta cadastrada (ou o padrão de R$ 1 mi). Meta do ano = soma das 12 bases.
 * - Só a falta acumulada dos meses JÁ FECHADOS do ano é redistribuída entre o mês e os seguintes,
 *   na proporção da base de cada um. Venda a mais não reduz meta (nunca fica abaixo da base).
 * - Recalcula na virada do mês: durante o mês a meta não muda. Para meses futuros, mostra a projeção de hoje.
 * - Por produto: mesma proporção da base; contratos arredondados para cima pelo preço de tabela.
 */
export function metaAjustada(mes: string, mesAtual: string, metas: Meta[], arrPorMes: Record<string, number>): MetaDoMes & { base: number; recalculada: boolean } {
  const base = metaDoMes(mes, metas);
  const ano = Number(mes.slice(0, 4));
  if (ano < ANO_INICIO_RECALCULO) return { ...base, base: base.total, recalculada: false };

  const meses = mesesDoAno(ano);
  // corte: os meses antes dele estão fechados e entram na falta acumulada.
  // Mês passado: a meta que ele teve na virada. Mês atual ou futuro: o que já fechou até hoje.
  const corte = mes < mesAtual ? mes : mesAtual > meses[0] ? mesAtual : meses[0];
  const fechados = meses.filter((m) => m < corte);
  const baseDe = (m: string) => metaDoMes(m, metas).total;
  const falta = fechados.reduce((s, m) => s + baseDe(m) - (arrPorMes[m] ?? 0), 0);
  const restantes = meses.filter((m) => m >= corte);
  const somaRestantes = restantes.reduce((s, m) => s + baseDe(m), 0);
  const extra = falta > 0 && somaRestantes > 0 ? (falta * base.total) / somaRestantes : 0;
  if (extra <= 0) return { ...base, base: base.total, recalculada: false };

  const total = base.total + extra;
  const porProduto = Object.fromEntries(
    PRODUTOS_META.map((p) => {
      const valor = base.total ? (total * base.porProduto[p].valor) / base.total : 0;
      return [p, { valor, contratos: Math.ceil(valor / PRECO_TABELA[p]) }];
    }),
  ) as Record<ProdutoMeta, { contratos: number; valor: number }>;
  return {
    padrao: base.padrao, porProduto, total,
    contratos: PRODUTOS_META.reduce((s, p) => s + porProduto[p].contratos, 0),
    base: base.total, recalculada: true,
  };
}
