"use client";
// Visão geral (/): card principal, mostrador da meta, 3 cartões trocáveis, dias no ritmo e estratégias.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { money, num, pct, pctTaxa } from "@/lib/formato";
import type { LinhaEstrategia } from "@/lib/metricas/estrategias";
import type { Chave, Painel } from "@/lib/painel";
import { usePeriodo } from "./Casca";
import { Hero } from "./Hero";
import { Funil } from "./Funil";
import { Placar } from "./Placar";
import { CHAVES, NOME, ROTA, fmtM, indicesDe } from "./indicadores";
import { C, Icone, Stt, useReduzMovimento, useTween } from "./ui";

/* ---------- cartões pequenos (1 clique troca; 2 cliques ou D abre o detalhado) ---------- */
function Pequeno({ P, k, per, quente, classe, onTroca, onDetalhe }: {
  P: Painel; k: Chave; per: string; quente: boolean; classe: string; onTroca: () => void; onDetalhe: () => void;
}) {
  const reduz = useReduzMovimento();
  const I = indicesDe(P, per), v = P.serie[k], D = P.porPeriodo[per], T = D.totais[k];
  const valor = useTween(T);
  const mx = Math.max(0, ...I.map((i) => v[i])) || 1;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chip = {
    arr: `meta ${money(P.meta.meta.total)}`,
    ga: `ticket ${D.totais.ga ? money(D.totais.arr / D.totais.ga) : "–"}`,
    fe: `show ${D.taxas.showRate.valor == null ? "–" : pct(D.taxas.showRate.valor)}`,
    at: `resposta ${D.taxas.resposta.valor == null ? "–" : pct(D.taxas.resposta.valor)}`,
  }[k];
  const sub = {
    arr: `${P.meta.meta.total ? pct(D.totais.arrMeta / P.meta.meta.total) : "–"} da meta · ${D.totais.ga} contratos`,
    ga: `de ${P.meta.meta.contratos} no mês · ${pctTaxa(D.taxas.fechamento)} fechamento`,
    fe: `${D.totais.ns} no-shows · ${D.totais.ag} agendadas`,
    at: `${num(I.length ? Math.round(T / I.length) : 0)} por dia útil`,
  }[k];
  return (
    <section className={`card h2 kpi sw ${quente ? "" : "glass"} ${classe}`} role="button" tabIndex={0}
      title="1 clique: vai para o principal · 2 cliques: detalhado" aria-label={`${NOME[k]}. Enter troca com o principal, D abre o detalhado`}
      onClick={() => { clearTimeout(timer.current); timer.current = setTimeout(onTroca, 250); }}
      onDoubleClick={(e) => { e.preventDefault(); clearTimeout(timer.current); onDetalhe(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTroca(); } else if (e.key === "d" || e.key === "D") onDetalhe(); }}>
      {quente ? <div className="g" style={{ background: "linear-gradient(160deg,rgba(250,236,206,.92) 0%,rgba(232,203,150,.88) 100%)" }} /> : null}
      <div className="body" style={quente ? { color: "#1b1305" } : undefined}>
        <div className="row sb">
          <div className="cap" style={{ whiteSpace: "nowrap", ...(quente ? { color: "rgba(27,19,5,.72)" } : {}) }}>{NOME[k]}</div>
          <span className="chip" style={quente ? { background: "rgba(27,19,5,.18)", color: "#1b1305" } : { background: "rgba(255,255,255,.08)" }}>{chip}</span>
        </div>
        <div style={{ marginTop: 12 }}><span className="kv sv">{fmtM(k, valor)}</span></div>
        <div style={{ marginTop: 6, fontSize: 12, color: quente ? "rgba(27,19,5,.65)" : C.t3 }}>{sub}</div>
        <div style={{ position: "absolute", left: 24, right: 24, bottom: 16, display: "flex", alignItems: "flex-end", gap: 4, height: 22 }}>
          {I.map((i, j) => (
            <div key={i} style={{
              flex: 1, height: `${Math.max(14, (v[i] / mx) * 100)}%`, borderRadius: 4,
              background: quente ? "rgba(60,40,10,.55)" : v[i] ? C.gold : "rgba(255,255,255,.12)",
              ...(reduz ? {} : { transformOrigin: "bottom", animation: `gr .5s var(--ease) ${150 + j * 40}ms backwards` }),
            }} />
          ))}
        </div>
        <span className="swp" aria-hidden="true"><Icone k="swap" s={14} sw={2.2} /></span>
      </div>
      {quente ? <div className="rim" /> : null}
    </section>
  );
}

function DiasNoRitmo({ P }: { P: Painel }) {
  const n = P.ritmo.filter(Boolean).length;
  return (
    <section className="card h2 kpi glass k4" aria-label="Dias no ritmo">
      <div className="body">
        <div className="row sb"><div className="cap">Dias no ritmo</div><span className="mut">acumulado vs. meta</span></div>
        <div style={{ marginTop: 12 }}><span className="kv">{n}<span style={{ color: C.t3, fontSize: ".6em" }}> de {P.ritmo.length}</span></span></div>
        <div style={{ position: "absolute", left: 24, right: 24, bottom: 16, display: "flex", gap: 4 }}>
          {P.ritmo.map((o, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ height: 16, borderRadius: 8, background: o ? C.gold : C.neg }} />
              <div className="mono" style={{ marginTop: 5, fontSize: 10, color: C.t3 }}>{P.dias[i].slice(0, 2)}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- estratégias + gaveta ---------- */
function Gaveta({ P, e, fechar }: { P: Painel; e: LinhaEstrategia; fechar: () => void }) {
  const xRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    xRef.current?.focus();
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && fechar();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [fechar]);
  const contratos = P.ganhos.filter((g) => e.ganhosIds.includes(g.id));
  return (
    <div className="dw" role="dialog" aria-modal="true" aria-labelledby="dwt" onClick={(ev) => ev.target === ev.currentTarget && fechar()}>
      <div className="dw-p">
        <div className="row sb">
          <h2 id="dwt" style={{ margin: 0, font: "300 30px/1.1 var(--font-geist-sans),sans-serif", letterSpacing: "-.04em" }}>{e.nome}</h2>
          <button className="dw-x" ref={xRef} aria-label="Fechar" onClick={fechar}>✕</button>
        </div>
        <div style={{ marginTop: 14 }}>
          <div className="mut">{e.tipo ? `${e.tipo} · ` : ""}{P.rotuloMes.split(" ")[0]}</div>
          <div style={{ marginTop: 16 }}>
            <Stt linhas={[
              ["Leads", num(e.leads)],
              ["Respostas", num(e.respostas)],
              ["Agendadas", e.leads ? `${e.agendadas} · ${pct(e.agendadas / e.leads)}` : String(e.agendadas)],
              ["Feitas", num(e.feitas)],
              ["Contratos", e.feitas ? `${e.ganhos} · ${pctTaxa(e.fechamento)} fechamento` : String(e.ganhos)],
              ["ARR", e.arr ? money(e.arr) : "–"],
              ["Investido", e.investimento ? money(e.investimento) : "–"],
              ["Custo por contrato", e.custoPorContrato ? money(e.custoPorContrato) : "–"],
            ]} />
          </div>
          <div className="cap" style={{ marginTop: 18 }}>Contratos</div>
          <div style={{ marginTop: 6 }}>
            {contratos.length ? contratos.map((g) => (
              <div className="rk" key={g.id}><span>{g.nome} <em>· {g.produto}</em></span><b className="mono">{money(g.valor)}</b></div>
            )) : <p className="mut">Nenhum contrato ainda.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Estrategias({ P, per }: { P: Painel; per: string }) {
  const [aberta, setAberta] = useState<LinhaEstrategia | null>(null);
  const linhas = P.porPeriodo[per].estrategias;
  const mx = Math.max(0, ...linhas.map((e) => e.arr)) || 1;
  const mesNome = P.rotuloMes.split(" ")[0];
  return (
    <section className="card glass tbl" aria-label="Estratégias">
      <div className="ttl">Estratégias</div>
      <div className="mut" style={{ marginTop: 3 }}>{mesNome[0].toUpperCase() + mesNome.slice(1)} · origem do lead no HubSpot · clique para abrir</div>
      <div className="trow th"><span>Estratégia</span><span className="c2">Funil</span><span className="c3">Fechamento</span><span>ARR</span><span /></div>
      {linhas.length === 0 ? <div className="vazio">Nenhum lead ou negócio no período.</div> : null}
      {linhas.map((e) => {
        const abrir = () => setAberta(e);
        return (
          <div className="trow" role="button" tabIndex={0} key={e.estrategia} onClick={abrir} onKeyDown={(ev) => ev.key === "Enter" && abrir()}>
            <div className="nm">{e.nome}<small>{e.tipo || " "}</small></div>
            <div className="v c2">{e.leads} → {e.agendadas} → {e.feitas}<small>leads → agend. → feitas</small></div>
            <div className="v c3">{e.feitas ? (e.fechamento.poucosDados ? <span className="poucos">{pct(e.fechamento.valor ?? 0)}</span> : pct(e.fechamento.valor ?? 0)) : "–"}
              <small>{e.investimento ? (e.ganhos ? `${money(e.investimento / e.ganhos)} por contrato` : `${money(e.investimento)} sem contrato`) : "sem investimento"}</small></div>
            <div className="v" style={e.arr ? { color: C.gold } : undefined}>{e.arr ? money(e.arr) : "–"}<small>{e.ganhos} contrato{e.ganhos === 1 ? "" : "s"}</small></div>
            <span className="ar" aria-hidden="true">→</span>
            <div className="bar"><i style={{ width: `${(e.arr / mx) * 100}%` }} /></div>
          </div>
        );
      })}
      {aberta ? <Gaveta P={P} e={aberta} fechar={() => setAberta(null)} /> : null}
    </section>
  );
}

export function VisaoGeral({ P }: { P: Painel }) {
  const { k: per, href } = usePeriodo();
  const router = useRouter();
  const [principal, setPrincipal] = useState<Chave>("arr");
  const D = P.porPeriodo[per] ? per : "mes";
  const detalhe = (k: Chave) => router.push(href(`/${ROTA[k]}`));
  const outros = CHAVES.filter((k) => k !== principal);

  return (
    <div className="grid shown">
      <Placar P={P} />
      <Hero P={P} k={principal} per={D} onDetalhe={() => detalhe(principal)} />
      {outros.map((k, i) => (
        <Pequeno key={k} P={P} k={k} per={D} quente={i === 0} classe={`k${i + 1}`} onTroca={() => setPrincipal(k)} onDetalhe={() => detalhe(k)} />
      ))}
      <DiasNoRitmo P={P} />
      <Funil P={P} per={D} />
      <Estrategias P={P} per={D} />
    </div>
  );
}
