// Endereços das telas de produto. Fica fora dos componentes "use client" porque a página do servidor também usa.
import type { ProdutoDash } from "./metricas/meta.ts";

export const PRODUTO_SLUG = { a3: "A3", "agency-club": "Agency Club", brain: "Mentoria Brain", conselho: "Conselho" } as const satisfies Record<string, ProdutoDash>;
const SLUG_DE: Record<ProdutoDash, string> = { A3: "a3", "Agency Club": "agency-club", "Mentoria Brain": "brain", Conselho: "conselho" };
export const slugDoProduto = (p: ProdutoDash) => SLUG_DE[p];
