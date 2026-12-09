"use client";
// Card principal (8 col): um dos 4 indicadores, curva acumulada ou barras por dia útil (porte do protótipo).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { money, num } from "@/lib/formato";
import type { Chave, Painel } from "@/lib/painel";
import { C, Icone, ease, useTween } from "./ui";
import { NOME, fmtM, indicesDe, periodoDe, tendencia } from "./indicadores";

function monotone(P: { x: number; y: number }[]) {
  const n = P.length;
  if (n < 2) return n ? `M${P[0].x},${P[0].y}` : "";
  const sg = (v: number) => (v < 0 ? -1 : 1), T = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const h0 = P[i].x - P[i - 1].x, h1 = P[i + 1].x - P[i].x, s0 = (P[i].y - P[i - 1].y) / h0, s1 = (P[i + 1].y - P[i].y) / h1, p = (s0 * h1 + s1 * h0) / (h0 + h1);
    T[i] = (sg(s0) + sg(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
  }
  const end = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ((3 * (b.y - a.y)) / (b.x - a.x) - t) / 2;
  T[0] = n > 2 ? end(P[0], P[1], T[1]) : (P[1].y - P[0].y) / (P[1].x - P[0].x);
  T[n - 1] = n > 2 ? end(P[n - 2], P[n - 1], T[n - 2]) : T[0];
  let d = `M${P[0].x},${P[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const a = P[i], b = P[i + 1], dx = (b.x - a.x) / 3;
    d += `C${a.x + dx},${a.y + dx * T[i]},${b.x - dx},${b.y - dx * T[i + 1]},${b.x},${b.y}`;
  }
  return d;
}

function Grande({ k, v }: { k: Chave; v: number }) {
  if (k !== "arr") return <>{num(Math.round(v))}</>;
  const a = Math.abs(v);
  return a >= 1e6
    ? <>R$ {num(a / 1e6, 2)}<small>mi</small></>
    : <>R$ {num(a / 1e3, a >= 1e5 ? 0 : 1)}<small>mil</small></>;
}

export function Hero({ P, k, per, onDetalhe }: { P: Painel; k: Chave; per: string; onDetalhe: () => void }) {
  const regiao = useRef<HTMLDivElement>(null), rodape = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ W: 0, H: 0, fb: 52 });
  const [vista, setVista] = useState<"curve" | "bar">("curve");
  const [toque, setToque] = useState<{ chave: string; i: number | null; y?: number } | null>(null);
  const [t, setT] = useState(1);
  const secao = useRef<HTMLElement>(null), kAnterior = useRef(k);

  const I = indicesDe(P, per), serie = P.serie[k];
  const d: { v: number; dia: number; l: string }[] = [];
  for (let j = 0, acc = 0; j < I.length; j++) {
    acc += serie[I[j]];
    d.push({ v: k === "arr" ? acc : serie[I[j]], dia: serie[I[j]], l: P.dias[I[j]] });
  }
  const n = d.length;
  // ponto destacado: o último dia, até a pessoa passar o dedo/mouse no gráfico
  const chave = `${k}|${per}|${vista}|${n}`;
  const ativo = toque?.chave === chave ? (toque.i == null ? null : { i: toque.i, y: toque.y }) : n ? { i: n - 1 } : null;
  const setAtivo = (a: { i: number; y?: number } | null) => setToque({ chave, i: a?.i ?? null, y: a?.y });
  const tr = tendencia(P, k, per);
  const cor = tr.dir === "up" ? C.gold : C.neg;
  const vals = d.map((x) => x.dia), soma = vals.reduce((a, b) => a + b, 0);
  const total = useTween(soma);

  useLayoutEffect(() => {
    const el = regiao.current;
    if (!el) return;
    const medir = () => setTam({ W: el.clientWidth, H: el.clientHeight, fb: rodape.current?.offsetHeight || 52 });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // anima quando muda indicador, período ou tipo de gráfico
  useEffect(() => {
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() + 30, ms = vista === "curve" ? 900 : 700;
    let raf = 0;
    const f = (agora: number) => {
      const p = reduz ? 1 : Math.max(0, Math.min(1, (agora - t0) / ms));
      setT(ease(p));
      if (p < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [chave, vista]);
  // ao trocar o indicador principal, o card "entra" de novo (classe swapin do protótipo)
  useEffect(() => {
    if (kAnterior.current === k) return; // só quando o indicador muda de fato
    kAnterior.current = k;
    const el = secao.current;
    if (!el) return;
    el.classList.remove("swapin");
    void el.offsetWidth;
    el.classList.add("swapin");
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.5) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [k]);

  const { W, H } = tam;
  const fb = H - tam.fb - (vista === "bar" ? 0 : 16), pt = 36;
  const vs = d.map((x) => x.v), lo = Math.min(...vs, 0), hi = Math.max(...vs, 0);
  const [d0, d1] = vista === "bar" ? [0, hi * 1.1 || 1] : [lo, hi + (hi - lo || 1) * 0.04];
  const Y = (v: number) => pt + ((d1 - v) / (d1 - d0 || 1)) * (fb - pt);
  const ai = ativo && n ? Math.min(ativo.i, n - 1) : null;

  let pontos: { x: number; y: number }[] = [];
  let grafico: React.ReactNode = null;
  if (W && n) {
    if (vista === "curve") {
      pontos = d.map((x, i) => ({ x: n > 1 ? (i * W) / (n - 1) : W / 2, y: Y(x.v) }));
      const L = monotone(pontos.length === 1 ? [{ x: 0, y: pontos[0].y }, { x: W, y: pontos[0].y }] : pontos);
      const x0 = pontos.length === 1 ? 0 : pontos[0].x, x1 = pontos.length === 1 ? W : pontos[n - 1].x;
      grafico = (
        <>
          <defs>
            <linearGradient id="pmf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cor} stopOpacity=".32" /><stop offset="1" stopColor={cor} stopOpacity="0" /></linearGradient>
            <clipPath id="pmr"><rect width={W * t} height={H} /></clipPath>
          </defs>
          <g clipPath="url(#pmr)">
            <path d={`${L}L${x1},${H}L${x0},${H}Z`} fill="url(#pmf)" fillOpacity=".6" />
            <path d={L} fill="none" stroke={cor} strokeWidth="2" />
          </g>
          {ai != null ? <circle cx={pontos[ai].x} cy={pontos[ai].y} r="6" fill={cor} stroke="#0b1020" strokeWidth="4" /> : null}
        </>
      );
    } else {
      const banda = W / n, bw = Math.min(banda * 0.6, 40);
      pontos = d.map((x, i) => ({ x: (i + 0.5) * banda, y: Y(x.v) }));
      grafico = (
        <>
          <defs><linearGradient id="pmb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cor} stopOpacity=".95" /><stop offset="1" stopColor={cor} stopOpacity=".3" /></linearGradient></defs>
          {pontos.map((p, i) => {
            const h = (fb - p.y) * t;
            return <rect key={i} x={p.x - bw / 2} y={fb - h} width={bw} height={Math.max(0, h)} rx={Math.min(6, bw / 2)} fill={i === ai ? cor : "url(#pmb)"} />;
          })}
        </>
      );
    }
  }

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!n) return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    const i = Math.max(0, Math.min(n - 1, vista === "curve" ? Math.round(x * (n - 1)) : Math.floor(x * n)));
    setAtivo({ i, y: ((e.clientY - r.top) * H) / r.height });
  };
  const teclas = (e: React.KeyboardEvent) => {
    const i = ativo?.i ?? n - 1, m: Record<string, number> = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: n - 1 };
    if (!(e.key in m)) return;
    e.preventDefault();
    setAtivo({ i: Math.max(0, Math.min(n - 1, m[e.key])) });
  };

  const ultimo = vals[n - 1] ?? 0, passo = k === "arr" ? ultimo : ultimo - (vals[n - 2] ?? 0);
  const periodo = periodoDe(P, per);
  const outros = k === "arr" ? P.porPeriodo[per].totais.arr - P.porPeriodo[per].totais.arrMeta : 0;

  return (
    <section ref={secao} className="card h1 hero" aria-label="Indicador principal">
      <div className="pm-region" ref={regiao}>
        <div className="pm-glow" style={{ background: `linear-gradient(to left, ${cor}24, transparent 75%)` }} />
        <svg className="pm-dots" aria-hidden="true"><defs><pattern id="pmd" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="currentColor" /></pattern></defs><rect width="100%" height="100%" fill="url(#pmd)" /></svg>
        <svg className="pm-svg" tabIndex={0} role="application" aria-label={`${NOME[k]} por dia útil`} viewBox={`0 0 ${W || 1} ${H || 1}`}
          onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setAtivo(null)} onClick={onDetalhe} onKeyDown={teclas}>
          {grafico}
        </svg>
        {ai != null && W ? (
          <div className="pm-tip on" aria-hidden="true" style={{ transform: `translate(${Math.max(130, pontos[ai]?.x ?? 0)}px,${ativo?.y ?? Math.max(78, (pontos[ai]?.y ?? 0) - 6)}px)` }}>
            <div className="pm-box"><div className="pm-tv">{fmtM(k, d[ai].v)}</div><div className="pm-td">{d[ai].l}</div></div>
          </div>
        ) : null}
      </div>
      <div className="pm-content">
        <div className="pm-head">
          <div className="pm-hs">
            <h3 className="pm-title">{NOME[k]}</h3>
            <div className="pm-toggle" role="group" aria-label="Tipo de gráfico">
              <button type="button" aria-label="Curva" aria-pressed={vista === "curve"} onClick={() => setVista("curve")}><Icone k="curve" s={15} /></button>
              <button type="button" aria-label="Barras" aria-pressed={vista === "bar"} onClick={() => setVista("bar")}><Icone k="bar" s={15} /></button>
            </div>
          </div>
          <span className="pm-trend" style={{ color: cor }} title={tr.tip}><Icone k={tr.dir} s={16} sw={2.5} />{tr.lbl}</span>
        </div>
        <div className="pm-total"><Grande k={k} v={total} /></div>
        <div className="pm-sub">
          {periodo.intervalo}/{P.mes.slice(0, 4)} · {n} dia{n === 1 ? "" : "s"} út{n === 1 ? "il" : "eis"}
          {outros > 0 ? ` · ${money(outros)} em outros produtos (fora da meta)` : ""}
        </div>
        <button type="button" className="pm-more" onClick={onDetalhe}>Ver detalhado <span aria-hidden="true">→</span></button>
      </div>
      <div className="pm-foot" ref={rodape}>
        <div className="pm-d">
          {n === 0 ? <span style={{ color: C.t3 }}>Sem dias úteis no período ainda</span>
            : k === "arr"
              ? <><b style={{ color: C.gold, fontWeight: 500 }}>+{money(passo)}</b> <span style={{ color: C.t3 }}>em {d[n - 1].l} · curva acumulada</span></>
              : n > 1
                ? <><b style={{ color: passo >= 0 ? C.gold : C.neg, fontWeight: 500 }}>{passo >= 0 ? "+" : "−"}{fmtM(k, Math.abs(passo))}</b> <span style={{ color: C.t3 }}>em {d[n - 1].l} vs. {d[n - 2].l}</span></>
                : <><b style={{ color: C.gold, fontWeight: 500 }}>{fmtM(k, ultimo)}</b> <span style={{ color: C.t3 }}>em {d[n - 1].l}</span></>}
        </div>
        <div className="pm-stats">
          <span><b>{fmtM(k, Math.max(0, ...vals))}</b> melhor dia</span><span>·</span>
          <span><b>{fmtM(k, n ? soma / n : 0)}</b> média/dia</span>
        </div>
      </div>
    </section>
  );
}
