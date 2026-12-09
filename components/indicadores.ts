// Os 4 indicadores trocáveis e a cor bom/ruim de cada um (limites em `configuracoes`, decisão D).

import { money, num, pct } from "@/lib/formato";
import type { Chave, Painel } from "@/lib/painel";

export const CHAVES: Chave[] = ["arr", "ga", "fe", "at"];
export const NOME: Record<Chave, string> = { arr: "ARR novo", ga: "Contratos ganhos", fe: "Reuniões feitas", at: "Ativações" };
export const ROTA: Record<Chave, string> = { arr: "arr", ga: "ganhos", fe: "reunioes", at: "ativacoes" };
export const DA_ROTA: Record<string, Chave> = { arr: "arr", ganhos: "ga", reunioes: "fe", ativacoes: "at" };

export const fmtM = (k: Chave, v: number) => (k === "arr" ? money(v) : num(Math.round(v)));

export const indicesDe = (P: Painel, k: string) => P.periodos.find((p) => p.k === k)?.indices ?? [];
export const periodoDe = (P: Painel, k: string) => P.periodos.find((p) => p.k === k) ?? P.periodos[P.periodos.length - 1];

export function tendencia(P: Painel, k: Chave, per: string): { dir: "up" | "down"; lbl: string; tip: string } {
  const D = P.porPeriodo[per], I = indicesDe(P, per), cfg = P.config, tx = D.taxas;
  const taxaTxt = (t: { valor: number | null; poucosDados: boolean }, nome: string) =>
    t.valor == null ? `sem ${nome}` : t.poucosDados ? `${pct(t.valor)} ${nome} · poucos dados` : `${pct(t.valor)} ${nome}`;
  if (k === "arr") {
    const total = P.meta.meta.total, du = P.dias.length;
    const ritmo = du ? (total * I.length) / du : 0;
    return {
      dir: D.totais.arrMeta >= ritmo ? "up" : "down",
      lbl: total ? `${pct(D.totais.arrMeta / total)} da meta` : "sem meta",
      tip: `Meta do mês: ${money(total)}${P.meta.meta.padrao ? " (meta padrão)" : ""}`,
    };
  }
  if (k === "ga") return { dir: (tx.fechamento.valor ?? 0) >= cfg.limite_fechamento ? "up" : "down", lbl: taxaTxt(tx.fechamento, "fechamento"), tip: "Ganhos que passaram por reunião ÷ reuniões feitas" };
  if (k === "fe") return { dir: (tx.showRate.valor ?? 0) >= cfg.limite_show_rate ? "up" : "down", lbl: taxaTxt(tx.showRate, "show rate"), tip: "Feitas ÷ (feitas + no-shows)" };
  return { dir: (tx.resposta.valor ?? 0) >= cfg.limite_resposta ? "up" : "down", lbl: taxaTxt(tx.resposta, "resposta"), tip: "Respostas ÷ ativações" };
}

export const serieDe = (P: Painel, k: Chave) => P.serie[k];
export const totalDe = (P: Painel, k: Chave, per: string) => P.porPeriodo[per].totais[k];
