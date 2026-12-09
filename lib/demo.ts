// Dados FICTÍCIOS para a página /demo (portfólio). Nada aqui vem do HubSpot nem do Supabase.
// Gerados de forma determinística (mesma semente = mesmos números a cada visita), simulando um time
// comercial de nov/2026 até 17/03/2027: leads, reuniões, negócios, ativações e metas.

import { diaLocal, diasDoMes, ehDiaUtil } from "./metricas/datas.ts";
import { ETAPA } from "./metricas/hubspot.ts";
import { contaNaMeta } from "./metricas/meta.ts";
import { CONFIG_PADRAO, type Ativacao, type Etapa, type Lead, type Meta, type Negocio, type Usuario } from "./metricas/tipos.ts";
import type { Dados } from "./painel.ts";

/** "Hoje" da demo: quarta-feira, 17 de março de 2027, 15:42 em São Paulo. */
export const DEMO_HOJE = "2027-03-17";
export const DEMO_AGORA = new Date("2027-03-17T18:42:00Z");

// gerador pseudoaleatório com semente (mulberry32)
function semente(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const USUARIOS: Usuario[] = [
  { email: "helena@garcezlabs.demo", nome: "Helena", owner_id: 1001, papel: "closer" },
  { email: "otavio@garcezlabs.demo", nome: "Otávio", owner_id: 1002, papel: "closer" },
  { email: "bruna@garcezlabs.demo", nome: "Bruna", owner_id: 1003, papel: "sdr" },
  { email: "rafael@garcezlabs.demo", nome: "Rafael", owner_id: 1004, papel: "revops" },
  { email: "marina@garcezlabs.demo", nome: "Marina", owner_id: null, papel: "gestor" },
];

const ETAPAS: Etapa[] = [
  { etapa_id: ETAPA.agendada, objeto: "negocio", nome: "Reunião Agendada", probabilidade: 0.2 },
  { etapa_id: ETAPA.noshow, objeto: "negocio", nome: "No-show", probabilidade: 0.1 },
  { etapa_id: ETAPA.relacionamento, objeto: "negocio", nome: "Manter Relacionamento", probabilidade: 0.1 },
  { etapa_id: ETAPA.negociacao, objeto: "negocio", nome: "Negociação", probabilidade: 0.6 },
  { etapa_id: ETAPA.ganho, objeto: "negocio", nome: "Ganho", probabilidade: 1 },
  { etapa_id: ETAPA.perdido, objeto: "negocio", nome: "Perdido", probabilidade: 0 },
  { etapa_id: "l-novo", objeto: "lead", nome: "Novo", probabilidade: null },
  { etapa_id: "l-contato", objeto: "lead", nome: "Em contato", probabilidade: null },
];

const ORIGENS: [string, number][] = [
  ["Outbound | Social selling", 0.3], ["Outbound | Referido", 0.16], ["Outbound | Lista de Evento", 0.18],
  ["Inbound | Anúncio", 0.16], ["Outbound | Lista Fria", 0.12], ["Inbound | Site", 0.08],
];
const PRODUTOS: [string, number, number[]][] = [
  ["A3", 0.3, [60000, 60000, 54000]], ["Agency Club", 0.45, [40000, 40000, 35000, 30000]],
  ["Mentoria Brain", 0.15, [120000]], ["Conselho", 0.1, [80000]],
];
const PREFIXOS = ["Clínica", "Studio", "Agência", "Instituto", "Grupo", "Escola", "Consultoria", "Odonto", "Espaço", "Ateliê", "Casa", "Rede"];
const NOMES = ["Aurora", "Vértice", "Prisma", "Lúmen", "Nômade", "Órbita", "Faro", "Pulso", "Horizonte", "Brava", "Cedro", "Delta", "Íris", "Jade",
  "Kairós", "Lince", "Mira", "Nobre", "Ômega", "Pinho", "Rota", "Sollar", "Terra", "Vela", "Alba", "Bússola", "Coral", "Duna", "Eixo", "Fênix"];

const iso = (dia: string, hora = 15) => `${dia}T${String(hora).padStart(2, "0")}:00:00.000Z`;
const somaDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};

let cache: Dados | null = null;

export function dadosDemo(): Dados {
  if (cache) return cache;
  const r = semente(20270317);
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const peso = <T,>(lista: [T, number, ...unknown[]][]) => {
    let x = r() * lista.reduce((s, l) => s + l[1], 0);
    for (const l of lista) { x -= l[1]; if (x <= 0) return l; }
    return lista[lista.length - 1];
  };
  let usados = 0;
  const nomeEmpresa = () => { usados++; return `${PREFIXOS[int(0, PREFIXOS.length - 1)]} ${NOMES[int(0, NOMES.length - 1)]}${usados > 300 ? ` ${usados}` : ""}`; };

  const negocios: Negocio[] = [];
  const leads: Lead[] = [];
  const ativacoes: Ativacao[] = [];
  let idNeg = 900000, idLead = 500000;

  const dias: string[] = [];
  for (let d = "2026-11-02"; d <= DEMO_HOJE; d = somaDias(d, 1)) dias.push(d);
  const ate = (d: string | null) => (d && d <= DEMO_HOJE ? d : null);

  const novoNegocio = (o: Partial<Negocio> & { id: number }): Negocio => ({
    nome: null, etapa_id: null, produto: null, valor: null, moeda: "BRL", owner_id: null, lead_id: null, fonte: null, motivo_perda: null,
    proxima_atividade_em: null, criado_em: null, fechamento_em: null, entrou_agendada_em: null, entrou_noshow_em: null,
    entrou_negociacao_em: null, entrou_ganho_em: null, entrou_perdido_em: null, ...o,
  });

  for (const dia of dias) {
    if (!ehDiaUtil(dia)) continue;
    // ativações do dia (SDR, BDR e um pouco dos closers, que também fazem relacionamento)
    for (const u of USUARIOS) {
      if (u.papel === "gestor") continue;
      const fator = u.papel === "closer" ? 0.25 : 1;
      for (const canal of ["whatsapp", "instagram", "ligacao_fria"] as const) {
        const q = Math.round(int(canal === "ligacao_fria" ? 3 : 6, canal === "ligacao_fria" ? 9 : 18) * fator);
        if (q > 0) ativacoes.push({ data: dia, email: u.email, canal, quantidade: q });
      }
    }
    // leads novos
    for (let i = 0, n = int(6, 10); i < n; i++) {
      const dono = r() < 0.6 ? 1003 : 1004;
      const origem = peso(ORIGENS)[0];
      const empresa = nomeEmpresa();
      const contato = r() < 0.55 ? ate(somaDias(dia, int(0, 2))) : null;
      const lead: Lead = { id: idLead++, nome: empresa, owner_id: dono, origem, criado_em: iso(dia, 13), entrou_contato_em: contato ? iso(contato, 16) : null };
      leads.push(lead);
      if (!contato || r() > 0.42) continue;

      // vira negócio: reunião agendada
      const [produto, , valores] = peso(PRODUTOS) as [string, number, number[]];
      const closer = produto === "A3" || produto === "Mentoria Brain" ? 1001 : 1002;
      const agendada = ate(somaDias(contato, int(1, 4)));
      if (!agendada) continue;
      const n0 = novoNegocio({ id: idNeg++, nome: empresa, produto, valor: valores[int(0, valores.length - 1)], owner_id: closer, lead_id: lead.id, criado_em: iso(agendada, 14), entrou_agendada_em: iso(agendada, 14) });
      let etapa: string = ETAPA.agendada;
      let neg: string | null = null;
      if (r() < 0.2) {
        const ns = ate(somaDias(agendada, int(1, 2)));
        if (ns) { n0.entrou_noshow_em = iso(ns, 17); etapa = ETAPA.noshow; neg = r() < 0.5 ? ate(somaDias(ns, int(3, 7))) : null; }
      } else neg = ate(somaDias(agendada, int(1, 5)));
      if (neg) {
        n0.entrou_negociacao_em = iso(neg, 18); etapa = ETAPA.negociacao;
        n0.fechamento_em = iso(somaDias(neg, 15), 15);
        const x = r();
        // janeiro mais fraco de propósito: a demo mostra a falta sendo redistribuída nos meses seguintes
        if (x < (neg.startsWith("2027-01") ? 0.2 : 0.36)) {
          const g = ate(somaDias(neg, int(4, 18)));
          if (g) { etapa = ETAPA.ganho; n0.entrou_ganho_em = iso(g, 19); n0.fechamento_em = iso(g, 15); }
        } else if (x < 0.62) {
          const p = ate(somaDias(neg, int(5, 20)));
          if (p) { etapa = ETAPA.perdido; n0.entrou_perdido_em = iso(p, 19); n0.motivo_perda = r() < 0.5 ? "Preço" : "Sem orçamento no momento"; }
        } else if (x < 0.75) etapa = ETAPA.relacionamento;
      }
      if (etapa === ETAPA.negociacao) n0.proxima_atividade_em = r() < 0.65 ? iso(somaDias(DEMO_HOJE, int(1, 7)), 14) : iso(somaDias(DEMO_HOJE, -int(2, 12)), 14);
      n0.etapa_id = etapa;
      negocios.push(n0);
    }
  }

  // Ajuste da história: jan abaixo da meta, fev batida, mar em andamento. Completa com vendas diretas
  // (de evento, sem reunião) até o ARR fictício de cada mês chegar perto do alvo.
  const alvo: Record<string, number> = { "2026-11": 640000, "2026-12": 760000, "2027-01": 840000, "2027-02": 1080000, "2027-03": 470000 };
  const arrMes = (mes: string) => negocios.reduce((s, n) => {
    if (n.etapa_id !== ETAPA.ganho || !contaNaMeta(n.produto)) return s;
    return diaLocal(n.fechamento_em)?.startsWith(mes) ? s + (n.valor ?? 0) : s;
  }, 0);
  for (const [mes, meta] of Object.entries(alvo)) {
    const uteis = diasDoMes(mes).filter((d) => ehDiaUtil(d) && d <= DEMO_HOJE);
    let guarda = 0;
    while (arrMes(mes) < meta - 25000 && guarda++ < 40) {
      const [produto, , valores] = peso(PRODUTOS) as [string, number, number[]];
      const dia = uteis[int(0, uteis.length - 1)];
      negocios.push(novoNegocio({
        id: idNeg++, nome: `${nomeEmpresa()} (evento)`, etapa_id: ETAPA.ganho, produto, valor: valores[0],
        owner_id: produto === "A3" || produto === "Mentoria Brain" ? 1001 : 1002, fonte: "Evento",
        criado_em: iso(dia, 12), fechamento_em: iso(dia, 15), entrou_ganho_em: iso(dia, 15),
      }));
    }
  }

  const metas: Meta[] = [];
  for (let m = 1; m <= 12; m++) {
    const mes = `2027-${String(m).padStart(2, "0")}-01`;
    metas.push({ mes, produto: "A3", contratos: 8, valor: 480000 }, { mes, produto: "Agency Club", contratos: 13, valor: 520000 });
  }

  cache = {
    negocios, leads, ativacoes, metas,
    investimentos: [
      { mes: "2027-03-01", estrategia: "Outbound | Social selling", valor: 6000 },
      { mes: "2027-03-01", estrategia: "Outbound | Lista de Evento", valor: 9000 },
      { mes: "2027-03-01", estrategia: "Inbound | Anúncio", valor: 7500 },
    ],
    etapas: ETAPAS,
    donos: USUARIOS.filter((u) => u.owner_id != null).map((u) => ({ owner_id: u.owner_id!, nome: u.nome })),
    usuarios: USUARIOS,
    config: CONFIG_PADRAO,
    ultimoSync: { terminado_em: new Date(DEMO_AGORA.getTime() - 3 * 60000).toISOString(), status: "ok", erro: null },
    ultimoSyncOk: new Date(DEMO_AGORA.getTime() - 3 * 60000).toISOString(),
  };
  return cache;
}
