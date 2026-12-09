"use client";
// Moldura das telas logadas: topo (marca, mês, sync, navegação, período) e rodapé.
// O período fica no endereço (?p=s2), para o voltar do celular e o link compartilhado funcionarem.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, use, useCallback, useEffect } from "react";
import { horaLocal } from "@/lib/metricas/datas.ts";
import { Logo, nomeMarca, useMarca } from "./marca";

type PeriodoTopo = { k: string; rotulo: string };
type Sync = { quando: string | null; estado: "ok" | "velho" | "erro" };

type Ctx = { k: string; set: (k: string) => void; href: (caminho: string) => string };
const PeriodoCtx = createContext<Ctx>({ k: "mes", set: () => {}, href: (c) => c });
export const usePeriodo = () => use(PeriodoCtx);

/** Atualiza a tela a cada 5 min (mesmo ritmo do sync), só com a aba visível. */
function useAtualizaSozinho() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 5 * 60 * 1000);
    const volta = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", volta);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", volta); };
  }, [router]);
}

/** Luz que segue o mouse nos cartões (estética Agency Day): grava a posição em --mx/--my do card. */
function useLuzNosCards() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(hover: none)").matches) return;
    let raf = 0;
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const card = (e.target as Element | null)?.closest?.(".card") as HTMLElement | null;
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    };
    document.addEventListener("pointermove", mover, { passive: true });
    return () => { cancelAnimationFrame(raf); document.removeEventListener("pointermove", mover); };
  }, []);
}

export function Casca(props: {
  rotuloMes: string;
  sync: Sync;
  periodos?: PeriodoTopo[];
  incompletos?: number;
  area?: string | null;
  /** Só números: sem Meu dia, Visão TV e RevOps no menu (João, gestor). */
  enxuto?: boolean;
  rodape?: React.ReactNode;
  /** Seletor de mês/ano: valor atual ("2027-01" ou "ano-2027"), opções e o mês de hoje. */
  seletor?: { valor: string; opcoes: { v: string; rotulo: string }[]; mesAtual: string };
  children: React.ReactNode;
}) {
  const { rotuloMes, sync, periodos = [], incompletos = 0, area, enxuto, rodape, seletor, children } = props;
  const marca = useMarca();
  const B = marca.base;
  const router = useRouter();
  const caminho = usePathname();
  const busca = useSearchParams();
  const pedido = busca.get("p");
  // O período vive só no endereço: replaceState atualiza o useSearchParams sem recarregar a página.
  const k = periodos.some((p) => p.k === pedido) ? pedido! : "mes";

  const set = useCallback((novo: string) => {
    const u = new URL(window.location.href);
    if (novo === "mes") u.searchParams.delete("p"); else u.searchParams.set("p", novo);
    window.history.replaceState(null, "", u.toString());
  }, []);

  useAtualizaSozinho();
  useLuzNosCards();
  const emMeuDia = caminho.startsWith("/meu-dia") || caminho.startsWith("/revops");
  // Links levam junto o mês escolhido (?mes=) e o período (?p=)
  const mesQ = busca.get("mes");
  const href = (c: string) => {
    const u = new URLSearchParams();
    if (mesQ) u.set("mes", mesQ);
    if (k !== "mes") u.set("p", k);
    const t = u.toString();
    const cam = B + (c === "/" && B ? "" : c);
    return t ? `${cam}?${t}` : cam;
  };
  const anual = seletor?.valor.startsWith("ano-") ?? false;
  const trocar = (v: string) => {
    if (v.startsWith("ano-")) { router.push(`${B || ""}/?ano=${v.slice(4)}`.replace("//", "/")); return; }
    const rel = B && caminho.startsWith(B) ? caminho.slice(B.length) || "/" : caminho;
    const destino = B + (rel === "/" || rel.startsWith("/produto/") || ["/arr", "/ganhos", "/reunioes", "/ativacoes"].includes(rel) ? (B && rel === "/" ? "" : rel) : B ? "" : "/");
    router.push(v === seletor?.mesAtual ? destino : `${destino}?mes=${v}`);
  };
  const syncTxt = sync.quando
    ? sync.estado === "erro" ? `Sync com erro · último ok ${horaLocal(sync.quando)}` : `HubSpot ao vivo · ${horaLocal(sync.quando)}`
    : "Aguardando o primeiro sync";

  return (
    <PeriodoCtx value={{ k, set, href }}>
      <div className="page"><div className="jb">
        <div className="shell">
          <div className="top">
            <Link className="mark" href={anual ? `${B}/?ano=${seletor!.valor.slice(4)}`.replace("//", "/") : href("/")} aria-label="Visão geral"><Logo largura={40} /><span>{nomeMarca()}</span></Link>
            <div className="who">
              <b>{marca.time} ·{" "}
                {seletor && !emMeuDia ? (
                  <select className="sel-mes" aria-label="Escolher mês ou ano" value={seletor.valor} onChange={(e) => trocar(e.target.value)}>
                    {seletor.opcoes.map((o) => <option key={o.v} value={o.v}>{o.rotulo}{o.v === seletor.mesAtual ? " (atual)" : ""}</option>)}
                  </select>
                ) : rotuloMes}
              </b>
              <span className={`live ${sync.estado === "ok" ? "" : sync.estado}`} title={sync.estado === "velho" ? "O último sync ok tem mais de 1 hora" : undefined}><i />{syncTxt}</span>
            </div>
            {incompletos > 0 && !emMeuDia ? (
              <Link className="alerta" href={`${href("/arr")}#incompletos`} title="Ganhos do mês com dado faltando no HubSpot">{incompletos} ganho{incompletos === 1 ? "" : "s"} incompleto{incompletos === 1 ? "" : "s"}</Link>
            ) : null}
            {!enxuto ? (
              <nav className="seg" aria-label="Telas">
              <Link href={anual ? `${B}/?ano=${seletor!.valor.slice(4)}`.replace("//", "/") : href("/")} aria-current={!emMeuDia && !caminho.endsWith("/tv") ? "page" : undefined}>Visão geral</Link>
              {!marca.demo ? <Link href="/meu-dia" aria-current={caminho.startsWith("/meu-dia") ? "page" : undefined}>Meu dia</Link> : null}
              <Link href={`${B}/tv`} title="Só os números principais, em tela cheia, para a TV do time">Visão TV</Link>
              {area && !marca.demo ? <Link href="/revops" aria-current={caminho.startsWith("/revops") ? "page" : undefined}>{area}</Link> : null}
            </nav>
            ) : null}
            <div className="ctl" style={{ visibility: emMeuDia || anual || !periodos.length ? "hidden" : "visible" }}>
              <div className="seg" role="group" aria-label="Período">
                {periodos.map((p) => (
                  <button key={p.k} type="button" aria-pressed={p.k === k} onClick={() => p.k !== k && set(p.k)}>{p.rotulo}</button>
                ))}
              </div>
            </div>
            {marca.demo ? <span className="chip" title="Dados fictícios para demonstração">Demo</span> : <form action="/auth/sair" method="post"><button className="sair" type="submit">Sair</button></form>}
          </div>
          {children}
          <div className="foot">{rodape}</div>
        </div>
      </div></div>
    </PeriodoCtx>
  );
}
