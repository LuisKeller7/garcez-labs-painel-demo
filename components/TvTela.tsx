"use client";
// Visão TV (/tv), pedido do Luís em 08/12/2026: só o que foi VENDIDO no mês, ocupando a TV inteira.
// Esquerda: total vendido. Direita: A3 e Agency Club. Sem meta, sem falta, sem ritmo. Atualiza sozinha a cada 5 min.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { num } from "@/lib/formato";
import { PRODUTOS_DASH } from "@/lib/metricas/meta.ts";
import { Logo, nomeDe, nomeMarca, useMarca } from "./marca";
import { horaLocal } from "@/lib/metricas/datas.ts";
import type { Painel } from "@/lib/painel";
import { useTween } from "./ui";

/** R$ gigante: "R$" e "mil/mi" menores. */
function Dinheiro({ v, classe }: { v: number; classe: string }) {
  const a = Math.abs(v);
  const [n, u] = a >= 1e6 ? [num(a / 1e6, a % 1e6 ? 2 : 0), "mi"] : a >= 1e3 ? [num(a / 1e3, a % 1e3 >= 100 ? 1 : 0), "mil"] : [num(a), ""];
  return <span className={classe}><small>R$</small>{n}{u ? <small>{u}</small> : null}</span>;
}

const contratos = (n: number) => `${n} contrato${n === 1 ? "" : "s"}`;

function Vendido({ P }: { P: Painel }) {
  const M = P.meta;
  const total = useTween(M.arrMeta);
  const qtd = PRODUTOS_DASH.reduce((s, p) => s + M.produtos[p].contratos, 0);
  const mes = P.rotuloMes.split(" ")[0];
  const marca = useMarca();
  return (
    <>
      <section className="card pl-card pl-meta tv-total" aria-label="Vendido no mês">
        <div className="pl-topo"><div><div className="pl-eyebrow">ARR novo · {PRODUTOS_DASH.map((p) => nomeDe(marca, p)).join(", ")}</div><div className="pl-titulo">Vendido em {mes}</div></div></div>
        <div className="tv-centro">
          <Dinheiro v={total} classe="pl-n1" />
          <div className="tv-sub">{contratos(qtd)}</div>
        </div>
      </section>
      <div className="tv-prods">
        {PRODUTOS_DASH.map((p) => <Produto key={p} nome={nomeDe(marca, p)} valor={M.produtos[p].arr} qtd={M.produtos[p].contratos} />)}
      </div>
    </>
  );
}

function Produto({ nome, valor, qtd }: { nome: string; valor: number; qtd: number }) {
  const v = useTween(valor);
  return (
    <section className="card pl-card tv-prod" aria-label={`Vendido ${nome}`}>
      <div className="pl-titulo">{nome}</div>
      <div className="tv-centro"><Dinheiro v={v} classe="pl-n2" /><div className="tv-sub">{contratos(qtd)}</div></div>
    </section>
  );
}

export function TvTela({ P }: { P: Painel }) {
  const router = useRouter();
  const marca = useMarca();
  const [agora, setAgora] = useState<Date | null>(null);
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    const tic = () => setAgora(new Date());
    const t0 = setTimeout(tic, 0);
    const relogio = setInterval(tic, 15_000);
    const dados = setInterval(() => router.refresh(), 5 * 60 * 1000);
    const fs = () => setCheia(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", fs);
    return () => { clearTimeout(t0); clearInterval(relogio); clearInterval(dados); document.removeEventListener("fullscreenchange", fs); };
  }, [router]);

  const telaCheia = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };
  const s = P.sync;

  return (
    <div className="tv-page">
      <header className="tv-topo">
        <div className="mark"><Logo largura={56} /><span>{nomeMarca()}</span></div>
        <div className="tv-mes">{marca.time} · {P.rotuloMes}</div>
        <div className="tv-dir">
          <span className={`live ${s.estado === "ok" ? "" : s.estado}`}><i />{s.quando ? `HubSpot · ${horaLocal(s.quando)}` : "Aguardando sync"}</span>
          <span className="tv-hora">{agora ? horaLocal(agora) : ""}</span>
          {!cheia ? <>
            <button type="button" className="tv-btn" onClick={telaCheia}>Tela cheia</button>
            <Link className="tv-btn" href={marca.base || "/"}>Painel</Link>
          </> : null}
        </div>
      </header>
      <main className="tv-grid shown">
        <Vendido P={P} />
      </main>
    </div>
  );
}
