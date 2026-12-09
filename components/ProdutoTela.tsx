"use client";
// Tela do produto (/produto/a3, /produto/agency-club): quem fechou no mês e quem está em aberto, com o lead.
// Pedido do Luís em 08/12/2026. Cada nome abre o negócio no HubSpot.

import Link from "next/link";
import { money, num, pct } from "@/lib/formato";
import { linkNegocio } from "@/lib/metricas/hubspot";
import type { Painel } from "@/lib/painel";
import { slugDoProduto } from "@/lib/produtos";
import { PRODUTOS_DASH, type ProdutoDash } from "@/lib/metricas/meta.ts";
import { nomeDe, useMarca } from "./marca";
import { usePeriodo } from "./Casca";
import { NoHubSpot, Stt, Tabela } from "./ui";


export function ProdutoTela({ P, produto }: { P: Painel; produto: ProdutoDash }) {
  const { href } = usePeriodo();
  const marca = useMarca();
  const M = P.meta.produtos[produto];
  const temMeta = produto === "A3" || produto === "Agency Club";
  const { fechados, abertos, relacionamento } = P.produtos[produto];
  const pipeline = abertos.reduce((s, a) => s + a.valor, 0);
  const ponderado = abertos.reduce((s, a) => s + a.valor * a.chance, 0);
  const porEtapa = abertos.reduce<Record<string, number>>((acc, a) => ((acc[a.etapa] = (acc[a.etapa] ?? 0) + 1), acc), {});
  const lead = (x: { lead: string | null; prospectou: string | null }) => (x.lead ? `${x.lead}${x.prospectou ? ` · ${x.prospectou}` : ""}` : "–");

  return (
    <div className="det">
      <div className="dtop">
        <Link className="back" href={href("/")}>← Visão geral</Link>
        <nav className="seg" aria-label="Produtos">
          {PRODUTOS_DASH.map((p) => (
            <Link key={p} href={href(`/produto/${slugDoProduto(p)}`)} aria-current={p === produto ? "page" : undefined}>{nomeDe(marca, p)}</Link>
          ))}
        </nav>
      </div>
      <div className="dbig">{money(M.arr)}{temMeta ? <small> de {money(M.metaValor)}</small> : null}</div>
      <p className="dsub">{nomeDe(marca, produto)} · {P.rotuloMes} · {temMeta ? `${M.contratos} de ${M.metaContratos} contratos${M.metaValor ? ` · ${pct(M.arr / M.metaValor)} da meta do produto` : ""}` : `${M.contratos} contrato${M.contratos === 1 ? "" : "s"} · sem meta própria, soma na meta geral do mês`}</p>

      <div className="dgrid">
        <div className="card glass d4">
          <div className="cap">Resumo</div>
          <Stt linhas={[
            ["Fechados no mês", `${M.contratos} · ${money(M.arr)}`],
            ["Ticket médio", M.ticketReal == null ? (temMeta ? `– (tabela ${money(M.precoTabela)})` : "–") : temMeta ? `${money(M.ticketReal)} (tabela ${money(M.precoTabela)})` : money(M.ticketReal)],
            ["Faltam", temMeta ? `${M.contratosFaltam} contrato${M.contratosFaltam === 1 ? "" : "s"}` : "sem meta própria"],
            ["Em aberto", `${abertos.length} · ${money(pipeline)}`],
            ["Pipeline ponderado", money(ponderado)],
            ["Em relacionamento", `${relacionamento.length} · ${money(relacionamento.reduce((s, x) => s + x.valor, 0))}`],
          ]} />
        </div>
        <div className="card glass d8">
          <div className="cap">Em aberto por etapa</div>
          <div className="prod-etapas">
            {Object.entries(porEtapa).map(([e, q]) => (
              <div key={e} className="prod-etapa"><b>{num(q)}</b><span>{e}</span></div>
            ))}
            {relacionamento.length ? <div className="prod-etapa rel"><b>{num(relacionamento.length)}</b><span>Manter relacionamento</span></div> : null}
            {!abertos.length && !relacionamento.length ? <p className="mut">Nenhum negócio em aberto.</p> : null}
          </div>
          <p className="mut" style={{ marginTop: 10 }}>Clique no nome do negócio para abrir no HubSpot.</p>
        </div>

        <div className="card glass d12">
          <div className="cap">Quem fechou · {P.rotuloMes.split(" ")[0]}</div>
          <Tabela cab={["Cliente", "Data", "Valor", "Closer", "Lead · quem prospectou", "Origem", "Dias"]}
            linhas={fechados.map((f) => [
              <NoHubSpot key="n" href={linkNegocio(f.id)}>{f.nome}</NoHubSpot>, f.data, money(f.valor, false), f.closer, lead(f), f.origem, f.dias ?? "–",
            ])}
            rodape={fechados.length ? ["Total", "", money(fechados.reduce((s, f) => s + f.valor, 0), false), "", "", "", ""] : undefined} />
        </div>

        <div className="card glass d12">
          <div className="cap">Em aberto · {abertos.length} negócio{abertos.length === 1 ? "" : "s"}</div>
          <Tabela cab={["Negócio", "Etapa", "Valor", "Chance", "Closer", "Lead · quem prospectou", "Origem", "Na etapa", "Próx. atividade"]}
            linhas={abertos.map((a) => [
              <NoHubSpot key="n" href={linkNegocio(a.id)}>{a.nome}</NoHubSpot>, a.etapa, money(a.valor, false), pct(a.chance), a.closer, lead(a), a.origem,
              a.diasNaEtapa == null ? "–" : `${a.diasNaEtapa} d`, a.semProxima ? "sem atividade" : a.proxima ?? "–",
            ])}
            classes={abertos.map((a) => [undefined, undefined, undefined, undefined, undefined, undefined, undefined,
              a.etapaId === "1114642817" && (a.diasNaEtapa ?? 0) > P.config.alerta_negociacao_dias ? "ng" : undefined,
              a.semProxima ? "ng" : undefined])}
            rodape={abertos.length ? ["Total", "", money(pipeline, false), "", "", "", "", "", ""] : undefined} />
        </div>
      <div className="card glass d12">
          <div className="cap">Em relacionamento · {relacionamento.length} negócio{relacionamento.length === 1 ? "" : "s"} (fora da negociação, para reativar)</div>
          <Tabela cab={["Negócio", "Valor", "Closer", "Lead · quem prospectou", "Origem", "Próx. atividade"]}
            linhas={relacionamento.map((x) => [
              <NoHubSpot key="n" href={linkNegocio(x.id)}>{x.nome}</NoHubSpot>, money(x.valor, false), x.closer, lead(x), x.origem, x.proxima ?? "–",
            ])}
            rodape={relacionamento.length ? ["Total", money(relacionamento.reduce((s, x) => s + x.valor, 0), false), "", "", "", ""] : undefined} />
        </div>
      </div>
    </div>
  );
}
