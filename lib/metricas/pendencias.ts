// Pendências da pessoa (docs/metricas.md §7) e alerta de dados incompletos (casos de borda).

import { diasEntre } from "./datas.ts";
import { ETAPA } from "./hubspot.ts";
import type { Ativacao, Lead, Negocio, Usuario } from "./tipos.ts";

export type Pendencia = {
  tipo: "sem_atividade" | "noshow" | "ativacoes";
  negocioId?: number;
  nome: string;
  texto: string;
  quando: string;
};

/** Papéis que registram ativações (decisão F, 07/12/2026; closers incluídos em 08/12/2026, pois também
 * fazem gestão de relacionamento). Vale para o registro no Meu dia e para a pendência do dia. */
export const PAPEIS_ATIVACAO = ["sdr", "revops", "closer"];

export function pendenciasDe(args: {
  usuario: Usuario;
  negocios: Negocio[];
  leads: Lead[];
  ativacoes: Ativacao[];
  hoje: string;
  agora: Date;
  noshowDias: number;
}): Pendencia[] {
  const { usuario, negocios, leads, ativacoes, hoje, agora, noshowDias } = args;
  const eu = usuario.owner_id;
  const out: Pendencia[] = [];
  const leadDono = new Map(leads.map((l) => [l.id, l.owner_id]));

  if (eu != null) {
    // Negociação sem atividade futura: próxima atividade vazia ou no passado (decisão de 07/12/2026)
    for (const n of negocios) {
      if (n.etapa_id !== ETAPA.negociacao || n.owner_id !== eu) continue;
      const prox = n.proxima_atividade_em ? new Date(n.proxima_atividade_em) : null;
      if (prox && prox.getTime() >= agora.getTime()) continue;
      out.push({
        tipo: "sem_atividade",
        negocioId: n.id,
        nome: n.nome ?? `Negócio ${n.id}`,
        texto: "negociação sem próxima atividade",
        quando: prox ? `${Math.floor(diasEntre(prox.toISOString(), agora))} dias` : "sem data",
      });
    }
    // No-show aberto há mais de N dias: para o closer e para quem marcou
    for (const n of negocios) {
      if (n.etapa_id !== ETAPA.noshow || !n.entrou_noshow_em) continue;
      const marcador = n.lead_id != null ? leadDono.get(n.lead_id) : null;
      if (n.owner_id !== eu && marcador !== eu) continue;
      const dias = Math.floor(diasEntre(n.entrou_noshow_em, agora));
      if (dias <= noshowDias) continue;
      out.push({ tipo: "noshow", negocioId: n.id, nome: n.nome ?? `Negócio ${n.id}`, texto: "no-show: reagendar", quando: `${dias} dias` });
    }
  }

  if (usuario.papel && PAPEIS_ATIVACAO.includes(usuario.papel)) {
    const fez = ativacoes.some((a) => a.data === hoje && a.email.toLowerCase() === usuario.email.toLowerCase());
    if (!fez) out.push({ tipo: "ativacoes", nome: "Ativações de hoje", texto: "ainda não registradas", quando: "hoje" });
  }
  return out;
}

export type Incompleto = { negocioId: number; nome: string; problemas: string[] };

/** Ganhos do mês com dado faltando: sem valor, sem produto da meta, moeda ≠ BRL. */
export function incompletos(ganhos: Negocio[]): Incompleto[] {
  return ganhos
    .map((n) => {
      const p: string[] = [];
      if (n.valor == null) p.push("sem valor");
      if (!n.produto) p.push("sem produto");
      else if (n.produto.includes(";")) p.push(`produto combinado (${n.produto})`);
      if (n.moeda && n.moeda.toUpperCase() !== "BRL") p.push(`moeda ${n.moeda}`);
      return { negocioId: n.id, nome: n.nome ?? `Negócio ${n.id}`, problemas: p };
    })
    .filter((x) => x.problemas.length > 0);
}
