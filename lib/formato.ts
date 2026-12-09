// Formatação de números igual à do protótipo (pt-BR).

export const num = (v: number, d = 0) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

/** R$ compacto: "R$ 1,25 mi", "R$ 480 mil", "R$ 449". `compacto=false` mostra o valor cheio. */
export function money(v: number, compacto = true): string {
  const a = Math.abs(v), s = (v < 0 ? "−" : "") + "R$ ";
  if (compacto && a >= 1e6) return s + num(a / 1e6, a % 1e6 ? 2 : 0) + " mi";
  if (compacto && a >= 1e3) return s + num(a / 1e3, a % 1e3 ? 1 : 0) + " mil";
  return s + num(a);
}

export const pct = (v: number, d = 0) => num(v * 100, d) + "%";

/** Taxa com "poucos dados" quando o denominador é pequeno (docs/metricas.md §2). */
export function pctTaxa(t: { valor: number | null; poucosDados: boolean }): string {
  if (t.valor == null) return "–";
  return t.poucosDados ? `${pct(t.valor)} (poucos dados)` : pct(t.valor);
}

export const CANAIS = [
  { k: "whatsapp", rotulo: "WhatsApp" },
  { k: "instagram", rotulo: "Instagram" },
  { k: "ligacao_fria", rotulo: "Ligação fria" },
] as const;

export const rotuloCanal = (k: string) => CANAIS.find((c) => c.k === k)?.rotulo ?? k;

/** "2026-12-04" → "04/12" */
export const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
