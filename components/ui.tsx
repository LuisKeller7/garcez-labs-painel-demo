"use client";
// Peças visuais do protótipo: cores, gradientes, ícones e número animado.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMarca } from "./marca";

// Paleta "liquid glass" escura (08/12/2026, 3ª versão). Os destaques do CSS (--acento) mudam com a combinação de cor.
export const C = {
  ink: "#eef0f6", t2: "#a3a9bd", t3: "#6f7690",
  gold: "#E2C38E", neg: "#f2766b", ok: "#34d399", champ: "#a78bfa", // gráficos usam o dourado JB fixo
};

export const GR = {
  navy: { top: "#5a74d6", base: "#16245e", bottom: "#22357e", core: "#040920" },
  gold: { top: "#f6e4c3", base: "#b08549", bottom: "#cfa766", core: "#231605" },
  deep: { top: "#6574ad", base: "#121b45", bottom: "#1b285c", core: "#040817" },
};

export function Fundo({ g }: { g: (typeof GR)[keyof typeof GR] }) {
  return (
    <>
      <div className="g" style={{ background: `linear-gradient(180deg,${g.top} 0%,${g.base} 36%,${g.base} 74%,${g.bottom} 100%)` }} />
      <div className="core" style={{ background: g.core }} />
    </>
  );
}

const ICO = {
  curve: <><path d="M3 3v16a2 2 0 0 0 2 2h16" /><path d="m19 9-5 5-4-4-3 3" /></>,
  bar: <><path d="M3 3v16a2 2 0 0 0 2 2h16" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" /></>,
  up: <><path d="m5 12 7-7 7 7" /><path d="M12 19V5" /></>,
  down: <><path d="M12 5v14" /><path d="m19 12-7 7-7-7" /></>,
  swap: <><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></>,
};

export function Icone({ k, s = 16, sw = 2 }: { k: keyof typeof ICO; s?: number; sw?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICO[k]}
    </svg>
  );
}

export const ease = (t: number) => 1 - Math.pow(1 - t, 3);

const MQ = "(prefers-reduced-motion: reduce)";
export function useReduzMovimento() {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(MQ); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia(MQ).matches,
    () => false,
  );
}

/** Número que "corre" até o valor novo (como o tween do protótipo). */
export function useTween(alvo: number, dur = 1000) {
  const [v, setV] = useState(0);
  const atual = useRef(0);
  useEffect(() => {
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const de = atual.current, t0 = performance.now();
    let raf = 0;
    const f = (agora: number) => {
      const t = reduz ? 1 : Math.min(1, (agora - t0) / dur);
      atual.current = de + (alvo - de) * ease(t);
      setV(atual.current);
      if (t < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [alvo, dur]);
  return v;
}

/** Linha "rótulo … valor" dos resumos. */
export const Stt = ({ linhas }: { linhas: [string, React.ReactNode][] }) => (
  <>
    {linhas.map(([a, b]) => (
      <div className="stt" key={a}><span>{a}</span><b>{b}</b></div>
    ))}
  </>
);

/** Ranking com barra (protótipo: .rk). */
export function Ranking({ linhas, fmt }: { linhas: { a: string; b?: string; v: number }[]; fmt?: (v: number) => string }) {
  const m = Math.max(0, ...linhas.map((l) => l.v)) || 1;
  if (!linhas.length) return <p className="mut">Nada no período.</p>;
  return (
    <>
      {linhas.map((l, i) => (
        <div className="rk" key={l.a + (l.b ?? "") + i}>
          <span>{l.a}{l.b ? <em> · {l.b}</em> : null}</span>
          <b className="mono">{fmt ? fmt(l.v) : l.v.toLocaleString("pt-BR")}</b>
          <div className="rb"><i style={{ width: `${(l.v / m) * 100}%` }} /></div>
        </div>
      ))}
    </>
  );
}

/** Nome do negócio com link para ele no HubSpot (abre em outra aba). */
export function NoHubSpot({ href, children }: { href: string; children: React.ReactNode }) {
  const m = useMarca();
  if (m.demo) return <span>{children}</span>; // demo: sem link (não expõe o portal real)
  return <a href={href} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecorationColor: "rgba(226,195,142,.4)", textUnderlineOffset: 3 }}>{children}</a>;
}

export function Tabela({ cab, linhas, rodape, classes }: { cab: string[]; linhas: React.ReactNode[][]; rodape?: React.ReactNode[]; classes?: (string | undefined)[][] }) {
  if (!linhas.length) return <p className="mut" style={{ marginTop: 10 }}>Nada no período.</p>;
  return (
    <div className="scroll">
      <table>
        <thead><tr>{cab.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {linhas.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className={classes?.[i]?.[j]}>{c}</td>)}</tr>
          ))}
        </tbody>
        {rodape ? <tfoot><tr>{rodape.map((c, j) => <td key={j}>{c}</td>)}</tr></tfoot> : null}
      </table>
    </div>
  );
}
