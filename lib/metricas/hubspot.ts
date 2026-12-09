// IDs fixos do HubSpot (docs/hubspot-mapa.md). Use sempre o ID, nunca o nome.

export const PORTAL = 0; // demo: sem portal real

export const ETAPA = {
  agendada: "1009463993",
  noshow: "1009464066",
  negociacao: "1114642817",
  ganho: "1009464068",
  perdido: "1009464069",
  /** "Manter Relacionamento" (criada em 08/12/2026): não perdido, mas fora da negociação. Não entra no pipeline. */
  relacionamento: "1510145644",
} as const;

export const ABERTAS: readonly string[] = [ETAPA.agendada, ETAPA.noshow, ETAPA.negociacao];

export const linkNegocio = (id: number) => `#negocio-${id}`; // demo: sem link para CRM
