// Linhas do banco, já com números convertidos (numeric do Postgres pode chegar como texto).
// Datas: ISO em UTC (timestamptz). Dias: "AAAA-MM-DD" no fuso de São Paulo.

export type Negocio = {
  id: number;
  nome: string | null;
  etapa_id: string | null;
  produto: string | null;
  valor: number | null;
  moeda: string | null;
  owner_id: number | null;
  lead_id: number | null;
  fonte: string | null;
  motivo_perda: string | null;
  proxima_atividade_em: string | null;
  criado_em: string | null;
  fechamento_em: string | null;
  entrou_agendada_em: string | null;
  entrou_noshow_em: string | null;
  entrou_negociacao_em: string | null;
  entrou_ganho_em: string | null;
  entrou_perdido_em: string | null;
};

export type Lead = {
  id: number;
  nome: string | null;
  owner_id: number | null;
  origem: string | null;
  criado_em: string | null;
  entrou_contato_em: string | null;
};

export type Canal = "whatsapp" | "instagram" | "ligacao_fria";

export type Ativacao = {
  data: string; // dia local
  email: string;
  canal: Canal;
  quantidade: number;
};

export type Meta = { mes: string; produto: "A3" | "Agency Club"; contratos: number; valor: number };
export type Investimento = { mes: string; estrategia: string; valor: number };
export type Etapa = { etapa_id: string; objeto: "negocio" | "lead"; nome: string; probabilidade: number | null };
export type Usuario = { email: string; nome: string; owner_id: number | null; papel: string | null; edita_metas?: boolean };
export type Dono = { owner_id: number; nome: string };

export type Config = {
  limite_fechamento: number;
  limite_show_rate: number;
  limite_resposta: number;
  meta_diaria_ativacoes: number;
  alerta_negociacao_dias: number;
  noshow_pendente_dias: number;
};

export const CONFIG_PADRAO: Config = {
  limite_fechamento: 0.2,
  limite_show_rate: 0.75,
  limite_resposta: 0.15,
  meta_diaria_ativacoes: 50,
  alerta_negociacao_dias: 14,
  noshow_pendente_dias: 2,
};
