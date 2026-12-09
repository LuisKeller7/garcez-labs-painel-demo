// Testes das métricas (docs/metricas.md). Rodar: npm test  (ou node --test lib/metricas/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { diaLocal, diasUteis, diasUteisPassados, diasUteisRestantes, indiceDiaUtil, periodos } from "./datas.ts";
import { contar, dataDaFeita, estrategiaDoNegocio, eventosDoMes, somarArr } from "./funil.ts";
import { ETAPA } from "./hubspot.ts";
import { arrMetaPorMes, diasNoRitmo, metaAjustada, metaDoMes, produtoDaMeta, resumoMeta, ritmoDoMes } from "./meta.ts";
import { dataDoGanho } from "./funil.ts";
import { taxa, taxasDoFunil } from "./taxas.ts";
import { diasAteFechar, mediana, tempoEmNegociacao } from "./ciclo.ts";
import { partesDaOrigem, porEstrategia } from "./estrategias.ts";
import { incompletos, pendenciasDe } from "./pendencias.ts";
import { eventosDoPeriodo, seriePorDiaUtil } from "./serie.ts";
import type { Etapa, Lead, Negocio } from "./tipos.ts";

const neg = (o: Partial<Negocio> & { id: number }): Negocio => ({
  nome: null, etapa_id: null, produto: null, valor: null, moeda: "BRL", owner_id: null, lead_id: null,
  fonte: null, motivo_perda: null, proxima_atividade_em: null, criado_em: null, fechamento_em: null,
  entrou_agendada_em: null, entrou_noshow_em: null, entrou_negociacao_em: null, entrou_ganho_em: null,
  entrou_perdido_em: null, ...o,
});
const lead = (o: Partial<Lead> & { id: number }): Lead => ({
  nome: null, owner_id: null, origem: null, criado_em: null, entrou_contato_em: null, ...o,
});
const ETAPAS: Etapa[] = [
  { etapa_id: ETAPA.agendada, objeto: "negocio", nome: "Reunião Agendada", probabilidade: 0.2 },
  { etapa_id: ETAPA.noshow, objeto: "negocio", nome: "No-show", probabilidade: 0.1 },
  { etapa_id: ETAPA.negociacao, objeto: "negocio", nome: "Negociação", probabilidade: 0.7 },
  { etapa_id: ETAPA.ganho, objeto: "negocio", nome: "Ganho", probabilidade: 1 },
];

// ---------- datas ----------
test("diaLocal: 01:30 UTC ainda é o dia anterior em São Paulo", () => {
  assert.equal(diaLocal("2026-12-05T01:30:00Z"), "2026-12-04");
  assert.equal(diaLocal("2026-12-05T03:00:00Z"), "2026-12-05");
  assert.equal(diaLocal(null), null);
  assert.equal(diaLocal("lixo"), null);
});

test("diasUteis: dezembro/2026 tem 23, janeiro/2027 tem 21", () => {
  assert.equal(diasUteis("2026-12").length, 23);
  assert.equal(diasUteis("2027-01").length, 21);
  assert.equal(diasUteis("2027-01")[0], "2027-01-01"); // sexta
});

test("indiceDiaUtil: fim de semana cai na sexta; mês que começa no sábado cai na segunda", () => {
  const u = diasUteis("2026-12");
  assert.equal(indiceDiaUtil("2026-12-04", u), 3); // sex
  assert.equal(indiceDiaUtil("2026-12-06", u), 3); // dom → sex
  assert.equal(indiceDiaUtil("2026-12-07", u), 4); // seg
  const ago = diasUteis("2026-08"); // 01/08/2026 é sábado
  assert.equal(indiceDiaUtil("2026-08-01", ago), 0);
  assert.equal(indiceDiaUtil("2026-11-30", u), -1);
});

test("periodos: semanas seg–sex dentro do mês + Mês", () => {
  const p = periodos("2027-01");
  assert.deepEqual(p.map((x) => x.k), ["s1", "s2", "s3", "s4", "s5", "mes"]);
  assert.equal(p[0].indices.length, 1); // só sexta 01/01
  assert.equal(p[0].intervalo, "01–01/01");
  assert.equal(p[1].intervalo, "04–08/01");
  assert.equal(p[5].indices.length, 21);
});

test("dias úteis passados e restantes contam hoje", () => {
  assert.equal(diasUteisPassados("2026-12", "2026-12-07"), 5);
  assert.equal(diasUteisRestantes("2026-12", "2026-12-07"), 19);
  assert.equal(diasUteisPassados("2026-12", "2026-12-06"), 4); // domingo
  assert.equal(diasUteisPassados("2026-11", "2026-12-07"), 21); // mês passado: todos
});

// ---------- funil ----------
const L1 = lead({ id: 1, owner_id: 88451346, origem: "Outbound | Lista de Evento", criado_em: "2026-12-01T12:00:00Z", entrou_contato_em: "2026-12-02T12:00:00Z" });
const L2 = lead({ id: 2, owner_id: 88451348, origem: "Outbound | Referido", criado_em: "2026-11-20T12:00:00Z", entrou_contato_em: "2026-12-03T02:00:00Z" });
const NEG = [
  // Ganhos de 04/12 lançados direto em Ganho (sem reunião): contam em ganhos e ARR, não em feitas
  neg({ id: 10, nome: "WT Publicidade - Agency Club", etapa_id: ETAPA.ganho, produto: "Agency Club", valor: 30000, owner_id: 88451347, lead_id: 1, fechamento_em: "2026-12-04T15:00:00Z", entrou_ganho_em: "2026-12-07T14:33:43Z" }),
  neg({ id: 11, nome: "Jorge Guedes - Agency Club", etapa_id: ETAPA.ganho, produto: "Agency Club", valor: 30000, owner_id: 88451347, fechamento_em: "2026-12-04T15:00:00Z", fonte: "Evento" }),
  // Passou por reunião, foi para Negociação e ganhou: conta agendada, feita (na Negociação) e ganho via reunião
  neg({ id: 12, nome: "Clínica X", etapa_id: ETAPA.ganho, produto: "A3", valor: 60000, owner_id: 89093822, lead_id: 2,
    entrou_agendada_em: "2026-12-01T13:00:00Z", entrou_negociacao_em: "2026-12-02T13:00:00Z", entrou_ganho_em: "2026-12-07T13:00:00Z", fechamento_em: null }),
  // No-show e depois perdido
  neg({ id: 13, etapa_id: ETAPA.perdido, owner_id: 89093822, entrou_agendada_em: "2026-12-01T13:00:00Z", entrou_noshow_em: "2026-12-02T13:00:00Z", entrou_perdido_em: "2026-12-03T13:00:00Z" }),
  // Combinado e em dólar: vai para outros / ARR 0
  neg({ id: 14, etapa_id: ETAPA.ganho, produto: "A3;JBClub", valor: 10000, moeda: "USD", fechamento_em: "2026-12-07T15:00:00Z" }),
  // Aberto em Negociação com closedate no mês: entra no ponderado
  neg({ id: 15, etapa_id: ETAPA.negociacao, produto: "A3", valor: 60000, owner_id: 89093822, entrou_agendada_em: "2026-11-20T13:00:00Z", entrou_negociacao_em: "2026-11-21T13:00:00Z", fechamento_em: "2026-12-20T15:00:00Z" }),
];
const ATIV = [
  { data: "2026-12-02", email: "Guilherme.Silva@duo.studio", canal: "whatsapp" as const, quantidade: 40 },
  { data: "2026-12-02", email: "guilherme.silva@duo.studio", canal: "instagram" as const, quantidade: 10 },
  { data: "2026-11-30", email: "guilherme.silva@duo.studio", canal: "whatsapp" as const, quantidade: 99 },
];
const EV = eventosDoMes("2026-12", { negocios: NEG, leads: [L1, L2], ativacoes: ATIV });

test("funil: contagens do mês", () => {
  assert.equal(contar(EV, "ativacao"), 50); // novembro fora
  assert.equal(contar(EV, "resposta"), 2); // L2: 02:00 UTC de 03/12 = 02/12 local
  assert.equal(contar(EV, "agendada"), 2);
  assert.equal(contar(EV, "feita"), 1);
  assert.equal(contar(EV, "noshow"), 1);
  assert.equal(contar(EV, "ganho"), 4);
  assert.equal(contar(EV, "perda"), 1);
  assert.equal(EV.find((e) => e.tipo === "resposta" && e.leadId === 2)?.dia, "2026-12-02");
});

test("funil: ganho usa closedate; sem closedate usa entrada em Ganho", () => {
  assert.equal(EV.find((e) => e.tipo === "ganho" && e.negocioId === 10)?.dia, "2026-12-04");
  assert.equal(EV.find((e) => e.tipo === "ganho" && e.negocioId === 12)?.dia, "2026-12-07");
});

test("funil: feita = primeira entre Negociação e Ganho, só com Reunião Agendada", () => {
  assert.equal(dataDaFeita(NEG[2]), "2026-12-02T13:00:00Z");
  assert.equal(dataDaFeita(NEG[0]), null);
});

test("funil: quem marcou = dono do lead; sem lead, o closer", () => {
  assert.equal(EV.find((e) => e.tipo === "agendada" && e.negocioId === 12)?.marcador, 88451348);
  assert.equal(EV.find((e) => e.tipo === "agendada" && e.negocioId === 13)?.marcador, 89093822);
});

test("ARR: dólar não soma; ganhos de 04/12 somam R$60 mil", () => {
  assert.equal(somarArr(EV), 120000);
  assert.equal(somarArr(EV, (e) => e.dia === "2026-12-04"), 60000);
});

test("estratégia do negócio: origem do lead; sem lead, fonte", () => {
  const leads = new Map([[1, L1]]);
  assert.equal(estrategiaDoNegocio(NEG[0], leads), "Outbound | Lista de Evento");
  assert.equal(estrategiaDoNegocio(NEG[1], leads), "Sem origem (fonte: Evento)");
});

// ---------- taxas ----------
test("taxa: denominador < 5 = poucos dados; zero = sem valor", () => {
  assert.deepEqual(taxa(1, 4), { valor: 0.25, num: 1, den: 4, poucosDados: true });
  assert.equal(taxa(3, 10).poucosDados, false);
  assert.equal(taxa(0, 0).valor, null);
});

test("taxas do funil: fechamento só com ganhos que passaram por reunião", () => {
  const t = taxasDoFunil(EV);
  assert.equal(t.fechamento.num, 1);
  assert.equal(t.fechamento.den, 1);
  assert.equal(t.showRate.valor, 0.5); // 1 feita, 1 no-show
  assert.equal(t.resposta.valor, 2 / 50);
  assert.equal(t.ativacaoAgendada.valor, 2 / 50);
  assert.equal(t.ganhoVsPerda.valor, 4 / 5);
});

// ---------- meta ----------
test("produtoDaMeta: só exatos; combinado e vazio = outros", () => {
  assert.equal(produtoDaMeta("A3"), "A3");
  assert.equal(produtoDaMeta("A3;JBClub"), "outros");
  assert.equal(produtoDaMeta(null), "outros");
});

test("metaDoMes: sem linha usa o padrão de R$1 mi", () => {
  const m = metaDoMes("2026-12", []);
  assert.equal(m.padrao, true);
  assert.equal(m.total, 1_000_000);
  assert.equal(m.contratos, 21);
  const j = metaDoMes("2027-01", [{ mes: "2027-01-01", produto: "A3", contratos: 10, valor: 600000 }]);
  assert.equal(j.padrao, false);
  assert.equal(j.porProduto.A3.valor, 600000);
  assert.equal(j.porProduto["Agency Club"].valor, 0);
});

test("resumoMeta: ARR, falta, ticket real, contratos que faltam e previsões", () => {
  const r = resumoMeta({ mes: "2026-12", hoje: "2026-12-07", ev: EV, metas: [], negocios: NEG, etapas: ETAPAS });
  assert.equal(r.arrMeta, 120000);
  assert.equal(r.arrOutros, 0);
  assert.equal(r.produtos["Agency Club"].contratos, 2);
  assert.equal(r.produtos["Agency Club"].ticketReal, 30000);
  assert.equal(r.produtos["Agency Club"].contratosFaltam, Math.ceil((520000 - 60000) / 30000)); // 16
  assert.equal(r.produtos.A3.contratosFaltam, Math.ceil((480000 - 60000) / 60000)); // 7
  assert.equal(r.falta, 880000);
  assert.equal(r.faltaPorDiaUtil, 880000 / 19);
  assert.equal(r.previsaoRitmo, (120000 / 5) * 23);
  assert.equal(r.previsaoPipeline, 120000 + 60000 * 0.7);
  assert.equal(r.pctMeta, 0.12);
});

test("ticket sem ganho no mês usa o preço de tabela", () => {
  const r = resumoMeta({ mes: "2026-12", hoje: "2026-12-07", ev: [], metas: [], negocios: [], etapas: ETAPAS });
  assert.equal(r.produtos.A3.ticketReal, null);
  assert.equal(r.produtos.A3.contratosFaltam, 8);
  assert.equal(r.previsaoRitmo, 0);
});

test("dias no ritmo: acumulado vs meta proporcional", () => {
  assert.deepEqual(diasNoRitmo([60, 0, 0, 0], 100, 3), [true, true, false]);
});

// ---------- série e período ----------
test("série por dia útil e eventos do período", () => {
  const u = diasUteis("2026-12");
  const s = seriePorDiaUtil(EV, "ganho", u, "valor");
  assert.equal(s[3], 60000); // sexta 04/12
  assert.equal(s[4], 60000); // segunda 07/12 (Clínica X) + USD 0
  const sem1 = periodos("2026-12")[0];
  assert.equal(contar(eventosDoPeriodo(EV, u, sem1.indices), "ganho"), 2);
});

// ---------- ciclo ----------
test("ciclo: mediana e dias até fechar", () => {
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([1, 2, 3, 4]), 2.5);
  assert.equal(mediana([]), null);
  assert.equal(diasAteFechar(NEG[2]), 6);
  assert.equal(diasAteFechar(NEG[0]), null);
});

test("tempo em negociação: alerta acima do limite", () => {
  const t = tempoEmNegociacao(NEG, new Date("2026-12-07T12:00:00Z"), 14);
  assert.equal(t.length, 1);
  assert.equal(t[0].dias, 15);
  assert.equal(t[0].alerta, true);
});

// ---------- estratégias ----------
test("partesDaOrigem", () => {
  assert.deepEqual(partesDaOrigem("Outbound | Referido"), { nome: "Referido", tipo: "Outbound" });
  assert.deepEqual(partesDaOrigem("Sem origem"), { nome: "Sem origem", tipo: "" });
});

test("por estratégia: leads, funil, ARR e custo por contrato", () => {
  const linhas = porEstrategia({
    mes: "2026-12", ev: EV, leads: [L1, L2],
    investimentos: [{ mes: "2026-12-01", estrategia: "Outbound | Lista de Evento", valor: 8000 }, { mes: "2026-12-01", estrategia: "Inbound | Anúncio", valor: 500 }],
  });
  const le = linhas.find((l) => l.estrategia === "Outbound | Lista de Evento")!;
  assert.equal(le.nome, "Lista de Evento");
  assert.equal(le.leads, 1);
  assert.equal(le.ganhos, 1);
  assert.equal(le.arr, 30000);
  assert.equal(le.custoPorContrato, 8000);
  const ref = linhas.find((l) => l.estrategia === "Outbound | Referido")!;
  assert.equal(ref.leads, 0); // criado em novembro
  assert.equal(ref.feitas, 1);
  const an = linhas.find((l) => l.estrategia === "Inbound | Anúncio")!;
  assert.equal(an.custoPorContrato, null);
  assert.equal(an.investimento, 500);
});

// ---------- pendências ----------
test("pendências: negociação sem atividade futura, no-show velho, ativações do SDR", () => {
  const agora = new Date("2026-12-07T15:00:00Z");
  const negs = [
    neg({ id: 1, nome: "Sem tarefa", etapa_id: ETAPA.negociacao, owner_id: 89093822 }),
    neg({ id: 2, nome: "Com tarefa", etapa_id: ETAPA.negociacao, owner_id: 89093822, proxima_atividade_em: "2026-12-08T12:00:00Z" }),
    neg({ id: 3, nome: "Tarefa vencida", etapa_id: ETAPA.negociacao, owner_id: 89093822, proxima_atividade_em: "2026-12-01T12:00:00Z" }),
    neg({ id: 4, nome: "No-show velho", etapa_id: ETAPA.noshow, owner_id: 88451347, lead_id: 9, entrou_noshow_em: "2026-12-03T12:00:00Z" }),
    neg({ id: 5, nome: "No-show novo", etapa_id: ETAPA.noshow, owner_id: 88451347, entrou_noshow_em: "2026-12-06T12:00:00Z" }),
  ];
  const leads = [lead({ id: 9, owner_id: 88451346 })];
  const mariel = pendenciasDe({ usuario: { email: "luis.dietrich@duo.studio", nome: "Mariel", owner_id: 89093822, papel: "closer" }, negocios: negs, leads, ativacoes: [], hoje: "2026-12-07", agora, noshowDias: 2 });
  assert.deepEqual(mariel.filter((p) => p.tipo !== "ativacoes").map((p) => p.negocioId), [1, 3]);
  assert.equal(mariel.at(-1)?.tipo, "ativacoes"); // closer também registra ativações (08/12/2026)
  const gui = pendenciasDe({ usuario: { email: "guilherme.silva@duo.studio", nome: "Guilherme", owner_id: 88451346, papel: "sdr" }, negocios: negs, leads, ativacoes: [], hoje: "2026-12-07", agora, noshowDias: 2 });
  assert.deepEqual(gui.map((p) => p.tipo), ["noshow", "ativacoes"]);
  const guiOk = pendenciasDe({ usuario: { email: "guilherme.silva@duo.studio", nome: "Guilherme", owner_id: 88451346, papel: "sdr" }, negocios: [], leads, ativacoes: [{ data: "2026-12-07", email: "guilherme.silva@duo.studio", canal: "whatsapp", quantidade: 3 }], hoje: "2026-12-07", agora, noshowDias: 2 });
  assert.equal(guiOk.length, 0);
});

test("incompletos: sem valor, sem produto, combinado, moeda", () => {
  const r = incompletos([NEG[0], neg({ id: 20 }), NEG[4]]);
  assert.deepEqual(r.map((x) => x.negocioId), [20, 14]);
  assert.deepEqual(r[0].problemas, ["sem valor", "sem produto"]);
  assert.deepEqual(r[1].problemas, ["produto combinado (A3;JBClub)", "moeda USD"]);
});

test("ritmo do mês: esperado hoje e diferença (dezembro: dia 5 de 23)", () => {
  const r = ritmoDoMes(60000, 1_000_000, 5, 23);
  assert.equal(Math.round(r.esperado), 217391);
  assert.equal(Math.round(r.diferenca), -157391);
  assert.equal(r.noRitmo, false);
  assert.equal(ritmoDoMes(300000, 1_000_000, 5, 23).noRitmo, true);
  assert.equal(ritmoDoMes(0, 1_000_000, 0, 23).noRitmo, true); // antes do 1º dia útil
});

// ---------- meta do ano e recálculo ----------
const vazio = (): Record<string, number> => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2027-${String(i + 1).padStart(2, "0")}`, 0]));

test("recálculo: falta de janeiro se espalha pelos 11 meses seguintes, na virada", () => {
  const arr = { ...vazio(), "2027-01": 670_000 }; // faltaram 330 mil
  const fev = metaAjustada("2027-02", "2027-02", [], arr);
  assert.equal(fev.recalculada, true);
  assert.equal(Math.round(fev.total), 1_030_000); // 1 mi + 330 mil / 11
  assert.equal(Math.round(fev.porProduto.A3.valor), Math.round(1_030_000 * 0.48));
  assert.equal(fev.porProduto.A3.contratos, Math.ceil((1_030_000 * 0.48) / 60_000)); // 9
  assert.equal(fev.porProduto["Agency Club"].contratos, Math.ceil((1_030_000 * 0.52) / 40_000)); // 14
  // janeiro (já fechado) continua com a meta que teve: 1 mi
  assert.equal(metaAjustada("2027-01", "2027-02", [], arr).total, 1_000_000);
});

test("recálculo: durante o mês a meta não muda com as vendas do próprio mês", () => {
  const a = metaAjustada("2027-02", "2027-02", [], { ...vazio(), "2027-01": 670_000, "2027-02": 0 });
  const b = metaAjustada("2027-02", "2027-02", [], { ...vazio(), "2027-01": 670_000, "2027-02": 900_000 });
  assert.equal(a.total, b.total);
});

test("recálculo: venda a mais não reduz a meta; compensa falta anterior", () => {
  assert.equal(metaAjustada("2027-02", "2027-02", [], { ...vazio(), "2027-01": 1_200_000 }).total, 1_000_000);
  // jan faltou 200 mil, fev sobrou 300 mil: em março não há falta acumulada
  const mar = metaAjustada("2027-03", "2027-03", [], { ...vazio(), "2027-01": 800_000, "2027-02": 1_300_000 });
  assert.equal(mar.total, 1_000_000);
  assert.equal(mar.recalculada, false);
});

test("recálculo: meses futuros mostram a projeção de hoje; 2026 não recalcula", () => {
  const abr = metaAjustada("2027-04", "2027-02", [], { ...vazio(), "2027-01": 670_000 });
  assert.equal(Math.round(abr.total), 1_030_000);
  assert.equal(metaAjustada("2027-03", "2026-12", [], vazio()).total, 1_000_000);
  assert.equal(metaAjustada("2026-12", "2026-12", [], {}).recalculada, false);
});

test("ARR da meta por mês: só A3 e Agency, mês local do ganho", () => {
  const r = arrMetaPorMes([
    neg({ id: 1, etapa_id: ETAPA.ganho, produto: "A3", valor: 60000, fechamento_em: "2027-02-01T02:00:00Z" }), // 31/01 local
    neg({ id: 2, etapa_id: ETAPA.ganho, produto: "JBClub", valor: 9000, fechamento_em: "2027-01-10T12:00:00Z" }),
    neg({ id: 3, etapa_id: ETAPA.negociacao, produto: "A3", valor: 60000, fechamento_em: "2027-01-10T12:00:00Z" }),
  ], 2027, (n) => n.etapa_id === ETAPA.ganho, dataDoGanho);
  assert.equal(r["2027-01"], 60000);
  assert.equal(r["2027-02"], 0);
});

test("Brain e Conselho somam na meta geral, sem meta própria; outros não", () => {
  const ev = eventosDoMes("2026-12", { negocios: [
    neg({ id: 1, etapa_id: ETAPA.ganho, produto: "Mentoria Brain", valor: 120000, fechamento_em: "2026-12-03T15:00:00Z" }),
    neg({ id: 2, etapa_id: ETAPA.ganho, produto: "Conselho", valor: 50000, fechamento_em: "2026-12-03T15:00:00Z" }),
    neg({ id: 3, etapa_id: ETAPA.ganho, produto: "JBClub", valor: 9000, fechamento_em: "2026-12-03T15:00:00Z" }),
    neg({ id: 4, etapa_id: ETAPA.ganho, produto: "A3", valor: 60000, fechamento_em: "2026-12-03T15:00:00Z" }),
  ], leads: [], ativacoes: [] });
  const r = resumoMeta({ mes: "2026-12", hoje: "2026-12-07", ev, metas: [], negocios: [], etapas: ETAPAS });
  assert.equal(r.arrMeta, 230000); // A3 + Brain + Conselho
  assert.equal(r.arrOutros, 9000); // JBClub fora
  assert.equal(r.falta, 770000);
  assert.equal(r.produtos["Mentoria Brain"].arr, 120000);
  assert.equal(r.produtos["Mentoria Brain"].contratosFaltam, 0);
  assert.equal(r.produtos.A3.contratosFaltam, 7); // a meta do A3 continua própria
});
