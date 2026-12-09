"use client";
// Telas detalhadas (/arr, /ganhos, /reunioes, /ativacoes): número grande, resumo, barras por dia útil, ranking e tabela.

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { money, num, pct, pctTaxa } from "@/lib/formato";
import { linkNegocio } from "@/lib/metricas/hubspot";
import type { Chave, Painel } from "@/lib/painel";
import { usePeriodo } from "./Casca";
import { CHAVES, NOME, ROTA, fmtM, indicesDe, periodoDe } from "./indicadores";
import { Funil } from "./Funil";
import { nomeDe, useMarca } from "./marca";
import { C, NoHubSpot, Ranking, Stt, Tabela, useReduzMovimento } from "./ui";

function Grande({ k, v }: { k: Chave; v: number }) {
  if (k !== "arr") return <>{num(Math.round(v))}</>;
  const a = Math.abs(v);
  return a >= 1e6 ? <>R$ {num(a / 1e6, 2)}<small>mi</small></> : <>R$ {num(a / 1e3, a >= 1e5 ? 0 : 1)}<small>mil</small></>;
}

/** Barras por dia útil do mês (até hoje); o período escolhido aceso, o resto apagado. */
function Barras({ P, k, per }: { P: Painel; k: Chave; per: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ W: 0, H: 0 });
  const [dica, setDica] = useState<{ x: number; y: number; i: number } | null>(null);
  const reduz = useReduzMovimento();
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const medir = () => setTam({ W: el.clientWidth, H: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const I = new Set(indicesDe(P, per));
  const n = P.hojeIdx + 1, v = P.serie[k].slice(0, n), mx = Math.max(0, ...v) || 1;
  const { W, H } = tam, pb = 24, pt = 20, bw = Math.min(40, (W / Math.max(1, n)) * 0.5);
  const X = (i: number) => ((i + 0.5) * W) / Math.max(1, n), Y = (x: number) => pt + (1 - x / mx) * (H - pb - pt - 14);
  const ganhosDia = (i: number) => P.ganhos.filter((g) => g.i === i);
  return (
    <div className="dfig" ref={host} style={{ position: "relative" }}>
      <svg aria-hidden="true" viewBox={`0 0 ${W || 1} ${H || 1}`}>
        {W ? v.map((x, i) => {
          const on = I.has(i), y = Y(x), h = H - pb - y;
          return (
            <g key={i}>
              <rect x={X(i) - bw / 2} y={y} width={bw} height={Math.max(2, h)} rx={Math.min(8, bw / 2)} fill={C.gold} opacity={on ? 1 : 0.22}
                style={reduz ? undefined : { transformBox: "fill-box", transformOrigin: "bottom", animation: `gr .7s var(--ease) ${i * 45}ms backwards` }} />
              {on && W > 460 && x ? <text x={X(i)} y={y - 7} textAnchor="middle" fontSize="10.5" fill={C.ink} fontFamily="var(--font-geist-mono),monospace">{k === "arr" ? num(x / 1e3) + "k" : x}</text> : null}
              <text x={X(i)} y={H - 5} textAnchor="middle" fontSize="11" fill={on ? C.ink : C.t3} fontFamily="var(--font-geist-mono),monospace">{P.dias[i].slice(0, 2)}</text>
              <rect x={(i * W) / n} y={0} width={W / n} height={H} fill="transparent"
                onPointerMove={(e) => { const r = host.current!.getBoundingClientRect(); setDica({ x: e.clientX - r.left, y: e.clientY - r.top, i }); }}
                onPointerLeave={() => setDica(null)} />
            </g>
          );
        }) : null}
      </svg>
      {dica ? (
        <div className="tip on" style={{ left: Math.min(dica.x + 16, W - 180), top: Math.max(0, dica.y - 70) }}>
          <div style={{ fontWeight: 600, marginBottom: 5 }}>{P.dias[dica.i]}/{P.mes.slice(0, 4)}</div>
          <div className="row sb" style={{ gap: 16, lineHeight: "20px" }}><span style={{ color: C.t2 }}>{NOME[k]}</span><b className="mono" style={{ fontWeight: 500 }}>{fmtM(k, v[dica.i])}</b></div>
          {k === "arr" ? ganhosDia(dica.i).map((g) => (
            <div key={g.id} className="row sb" style={{ gap: 16, lineHeight: "20px" }}><span style={{ color: C.t2 }}>{g.nome}</span><b className="mono" style={{ fontWeight: 500 }}>{money(g.valor)}</b></div>
          )) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Detalhe({ P, k }: { P: Painel; k: Chave }) {
  const { k: pedido, href } = usePeriodo();
  const marca = useMarca();
  const per = P.porPeriodo[pedido] ? pedido : "mes";
  const D = P.porPeriodo[per], T = D.totais[k], I = indicesDe(P, per), periodo = periodoDe(P, per);
  const M = P.meta;
  const ganhosPer = P.ganhos.filter((g) => I.includes(g.i));
  const cartao = (classe: string, titulo: string, corpo: React.ReactNode, id?: string) => (
    <div className={`card glass ${classe}`} id={id}><div className="cap">{titulo}</div>{corpo}</div>
  );
  const grafico = cartao("d8", "Por dia útil", <Barras P={P} k={k} per={per} />);

  let corpo: React.ReactNode = null;
  if (k === "arr") {
    const prods = (["A3", "Agency Club"] as const).map((p) => ({ a: nomeDe(marca, p), b: `${M.produtos[p].contratos} de ${M.produtos[p].metaContratos} · ticket ${money(M.produtos[p].ticketReal ?? M.produtos[p].precoTabela)}${M.produtos[p].ticketReal == null ? " (tabela)" : ""} · faltam ${M.produtos[p].contratosFaltam}`, v: M.produtos[p].arr }));
    for (const p of ["Mentoria Brain", "Conselho"] as const) if (M.produtos[p].arr > 0 || M.produtos[p].contratos > 0)
      prods.push({ a: nomeDe(marca, p), b: `${M.produtos[p].contratos} contrato${M.produtos[p].contratos === 1 ? "" : "s"} · sem meta própria`, v: M.produtos[p].arr });
    if (M.arrOutros > 0) prods.push({ a: "Outros", b: `${M.contratosOutros} contrato${M.contratosOutros === 1 ? "" : "s"} · fora da meta`, v: M.arrOutros });
    corpo = <>
      {cartao("d4", "Resumo", <Stt linhas={[
        ["Meta do mês", `${money(M.meta.total)}${M.meta.padrao ? " (padrão)" : ""}`], ["Falta", money(M.falta)], ["Por dia útil", money(M.faltaPorDiaUtil)],
        ["Fecha no ritmo", money(M.previsaoRitmo)], ["Com o pipeline", money(M.previsaoPipeline)],
      ]} />)}
      {grafico}
      {cartao("d5", "Por produto · mês", <div style={{ marginTop: 8 }}><Ranking linhas={prods} fmt={(v) => money(v)} /></div>)}
      {cartao("d7", "Contratos do período", <Tabela cab={["Cliente", "Produto", "Closer", "Dias", "Valor"]}
        linhas={ganhosPer.map((g) => [<NoHubSpot key="n" href={linkNegocio(g.id)}>{g.nome}</NoHubSpot>, nomeDe(marca, g.produto), g.closer, g.dias ?? "–", money(g.valor, false)])}
        rodape={ganhosPer.length ? ["Total", "", "", "", money(ganhosPer.reduce((a, g) => a + g.valor, 0), false)] : undefined} />)}
      {P.incompletos.length ? cartao("d12", "Ganhos com dado faltando no HubSpot", <Tabela cab={["Negócio", "Problema"]}
        linhas={P.incompletos.map((x) => [<NoHubSpot key="n" href={linkNegocio(x.negocioId)}>{x.nome} ↗</NoHubSpot>, x.problemas.join(" · ")])} />, "incompletos") : null}
    </>;
  }
  if (k === "ga") {
    corpo = <>
      {cartao("d4", "Resumo", <Stt linhas={[
        ["Ticket médio", T ? money(D.totais.arr / T) : "–"], ["Fechamento", pctTaxa(D.taxas.fechamento)],
        ["Ganho vs. perda", pctTaxa(D.taxas.ganhoVsPerda)],
        ["Ciclo (mediana)", D.medianaCiclo == null ? "–" : `${num(D.medianaCiclo)} dias`], ["Meta de contratos", `${M.meta.contratos} no mês`],
      ]} />)}
      {grafico}
      {cartao("d5", "Por closer", <div style={{ marginTop: 8 }}><Ranking linhas={D.closers.map((c) => ({ a: c.nome, b: money(c.arr), v: c.ganhos }))} /></div>)}
      {cartao("d7", "Em negociação", <Tabela cab={["Negócio", "Closer", "Dias", "Chance", "Valor"]}
        linhas={P.negociacao.map((a) => [<NoHubSpot key="n" href={linkNegocio(a.id)}>{a.nome}</NoHubSpot>, a.closer, a.dias, pct(a.chance), money(a.valor, false)])}
        classes={P.negociacao.map((a) => [undefined, undefined, a.alerta ? "ng" : undefined])} />)}
    </>;
  }
  if (k === "fe") {
    corpo = <>
      <Funil P={P} per={per} className="d12" />
      {cartao("d4", "Resumo", <Stt linhas={[
        ["Agendadas", num(D.totais.ag)], ["No-shows", num(D.totais.ns)], ["Show rate", pctTaxa(D.taxas.showRate)],
        ["Agendamento", pctTaxa(D.taxas.agendamento)], ["Viraram contrato", num(D.taxas.fechamento.num)],
      ]} />)}
      {grafico}
      {cartao("d5", "Por closer", <div style={{ marginTop: 8 }}><Ranking linhas={D.closers.map((c) => ({ a: c.nome, b: c.produto || undefined, v: c.feitas }))} /></div>)}
      {cartao("d7", "No-shows para reagendar", <Tabela cab={["Negócio", "Closer", "Data"]} linhas={P.noshows.map((x) => [<NoHubSpot key="n" href={linkNegocio(x.id)}>{x.nome}</NoHubSpot>, x.closer, x.data])} />)}
    </>;
  }
  if (k === "at") {
    const re = D.totais.re;
    corpo = <>
      {cartao("d4", "Resumo", <Stt linhas={[
        ["Respostas", num(re)], ["Taxa de resposta", pctTaxa(D.taxas.resposta)],
        ["Média por dia", num(I.length ? Math.round(T / I.length) : 0)], ["Agendadas", num(D.totais.ag)],
      ]} />)}
      {grafico}
      {cartao("d5", "Por pessoa e canal", <div style={{ marginTop: 8 }}>
        <Ranking linhas={D.ativacoes.map((x) => ({ a: x.pessoa, b: x.canal, v: x.qtd }))} />
        <div className="cap" style={{ marginTop: 16 }}>Respostas por pessoa</div>
        <div style={{ marginTop: 6 }}><Ranking linhas={D.respostas.map((x) => ({ a: x.pessoa, v: x.qtd }))} /></div>
      </div>)}
      {cartao("d7", "Dia a dia", <Tabela cab={["Dia", "Ativações", "Respostas", "Taxa"]}
        linhas={I.map((i) => [P.dias[i], P.serie.at[i], P.serie.re[i], P.serie.at[i] ? pct(P.serie.re[i] / P.serie.at[i]) : "–"])}
        rodape={I.length ? ["Total", num(T), num(re), T ? pct(re / T) : "–"] : undefined} />)}
    </>;
  }

  return (
    <div className="det">
      <div className="dtop">
        <Link className="back" href={href("/")}>← Visão geral</Link>
        <nav className="seg" aria-label="Indicadores">
          {CHAVES.map((x) => <Link key={x} href={href(`/${ROTA[x]}`)} aria-current={x === k ? "page" : undefined}>{NOME[x]}</Link>)}
        </nav>
      </div>
      <div className="dbig"><Grande k={k} v={T} /></div>
      <p className="dsub">{NOME[k]} · {periodo.rotulo.toLowerCase()} · {periodo.intervalo}/{P.mes.slice(0, 4)}</p>
      <div className="dgrid">{corpo}</div>
    </div>
  );
}

