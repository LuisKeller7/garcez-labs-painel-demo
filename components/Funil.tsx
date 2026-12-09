"use client";
// Funil do período (pedido do Luís em 08/12/2026): as 3 conversões em destaque e o funil completo.
// Ativação → agendada · Marcada → feita (show rate) · Feita → venda (fechamento). Regras: docs/metricas.md §2.

import Link from "next/link";
import { money, num, pct } from "@/lib/formato";
import { usePeriodo } from "./Casca";
import { PRODUTOS_DASH } from "@/lib/metricas/meta.ts";
import { nomeDe, useMarca } from "./marca";
import { slugDoProduto } from "@/lib/produtos";
import type { Taxa } from "@/lib/metricas/taxas";
import type { Painel } from "@/lib/painel";

const txt = (t: Taxa) => (t.valor == null ? "–" : pct(t.valor));

function Conv({ rot, t, de, para, limite }: { rot: string; t: Taxa; de: string; para: string; limite?: number }) {
  const cor = t.valor == null || limite == null ? "" : t.valor >= limite ? "bom" : "ruim";
  return (
    <div className={`fn-conv ${cor}`}>
      <div className="fn-rot">{rot}</div>
      <div className="fn-num">{txt(t)}</div>
      <div className="fn-sub">{num(t.num)} {para} de {num(t.den)} {de}{t.poucosDados && t.valor != null ? " · poucos dados" : ""}</div>
    </div>
  );
}

export function Funil({ P, per, className = "" }: { P: Painel; per: string; className?: string }) {
  const D = P.porPeriodo[per] ?? P.porPeriodo.mes, T = D.totais, x = D.taxas, cfg = P.config;
  const etapas: { nome: string; v: number; taxa?: Taxa; rotTaxa?: string }[] = [
    { nome: "Ativações", v: T.at },
    { nome: "Respostas", v: T.re, taxa: x.resposta, rotTaxa: "resposta" },
    { nome: "Agendadas", v: T.ag, taxa: x.agendamento, rotTaxa: "agendamento" },
    { nome: "Feitas", v: T.fe, taxa: x.showRate, rotTaxa: "show rate" },
    { nome: "Vendas", v: x.fechamento.num, taxa: x.fechamento, rotTaxa: "fechamento" },
  ];
  const mx = Math.max(1, ...etapas.map((e) => e.v));
  const { href } = usePeriodo();
  const marca = useMarca();
  const R = P.relacionamento;
  return (
    <section className={`card glass fn ${className}`} aria-label="Funil e conversões">
      <div className="row sb"><div className="ttl">Funil e conversões</div><span className="mut">{P.periodos.find((p) => p.k === per)?.rotulo ?? "Mês"}</span></div>
      <div className="fn-convs">
        <Conv rot="Ativação → reunião marcada" t={x.ativacaoAgendada} de="ativações" para="marcadas" />
        <Conv rot="Marcada → feita (show rate)" t={x.showRate} de="realizadas ou no-show" para="feitas" limite={cfg.limite_show_rate} />
        <Conv rot="Feita → venda (fechamento)" t={x.fechamento} de="feitas" para="vendas" limite={cfg.limite_fechamento} />
      </div>
      <div className="fn-etapas">
        {etapas.map((e) => (
          <div className="fn-etapa" key={e.nome}>
            {e.taxa ? <div className="fn-seta"><span>{txt(e.taxa)}</span><em>{e.rotTaxa}</em></div> : null}
            <div className="fn-barra"><i style={{ height: `${Math.max(4, (e.v / mx) * 100)}%` }} /></div>
            <b>{num(e.v)}</b><span>{e.nome}</span>
          </div>
        ))}
      </div>
      <div className="fn-rel">
        <div>
          <div className="fn-rot">Em relacionamento · fora da negociação</div>
          <div className="fn-rel-num"><b>{num(R.total)}</b> negócio{R.total === 1 ? "" : "s"} <span>· {money(R.valor)} em base para reativar</span></div>
        </div>
        <div className="fn-rel-prod">
          {PRODUTOS_DASH.map((p) => (
            <Link key={p} href={href(`/produto/${slugDoProduto(p)}`)}>{nomeDe(marca, p)}: <b>{P.produtos[p].relacionamento.length}</b> →</Link>
          ))}
          {(() => { const o = R.total - PRODUTOS_DASH.reduce((s, p) => s + P.produtos[p].relacionamento.length, 0); return o > 0 ? <span>outros: <b>{o}</b></span> : null; })()}
        </div>
      </div>
      <p className="mut" style={{ marginTop: 10 }}>Show rate = feitas ÷ (feitas + no-shows): reuniões marcadas no período podem ainda não ter acontecido. Vendas = ganhos que passaram por reunião.</p>
    </section>
  );
}
