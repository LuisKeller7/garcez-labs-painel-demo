"use client";
// Visão do ano (/?ano=2027): vendido no ano vs. meta do ano, ritmo do ano e os 12 meses com a meta recalculada.
// Regras em docs/metricas.md §3.1 (decisões do Luís em 07/12/2026).

import Link from "next/link";
import { money, num, pct } from "@/lib/formato";
import type { Ano } from "@/lib/painel";
import { useTween } from "./ui";
import { useMarca } from "./marca";

function Dinheiro({ v, classe }: { v: number; classe: string }) {
  const a = Math.abs(v);
  const [n, u] = a >= 1e6 ? [num(a / 1e6, a % 1e6 ? 2 : 0), "mi"] : a >= 1e3 ? [num(a / 1e3, a % 1e3 >= 100 ? 1 : 0), "mil"] : [num(a), ""];
  return <span className={classe}><small>R$</small>{n}{u ? <small>{u}</small> : null}</span>;
}

const ABREV = (nome: string) => nome.slice(0, 3);

export function VisaoAno({ A }: { A: Ano }) {
  const marca = useMarca();
  const vendido = useTween(A.vendido);
  const R = A.ritmo;
  const pilula = !A.comecou
    ? { cls: "neutro", txt: `Começa em 01/01/${A.ano}` }
    : R.noRitmo ? { cls: "ok", txt: `No ritmo do ano · ${money(R.diferenca)} à frente` } : { cls: "baixo", txt: `Abaixo do ritmo do ano · ${money(-R.diferenca)} atrás` };
  const esperadoPct = A.metaAno ? Math.min(1, R.esperado / A.metaAno) : 0;
  const mx = Math.max(1, ...A.meses.map((m) => Math.max(m.meta, m.vendido)));

  return (
    <div className="grid shown">
      <section className="card pl-card pl-meta" aria-label="Meta do ano">
        <div className="pl-topo">
          <div>
            <div className="pl-eyebrow">Meta do ano · {money(A.metaAno)}</div>
            <div className="pl-titulo">Vendido em {A.ano}</div>
          </div>
        </div>
        <div className="pl-gigante">
          <Dinheiro v={vendido} classe="pl-n1" />
          <span className="pl-de">/ {money(A.metaAno)}</span>
        </div>
        <div className="pl-linha-sub">{A.pct == null ? "–" : pct(A.pct)} da meta do ano</div>
        <span className={`pl-pilula ${pilula.cls}`} role="status"><i />{pilula.txt}</span>
        <div className="pl-trilho" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (A.pct ?? 0) * 100)}%` }} />
          {A.comecou ? <b style={{ left: `${esperadoPct * 100}%` }} title="Onde deveríamos estar hoje" /> : null}
        </div>
        <div className="pl-rodape">
          <span>Vendido <b>{money(A.vendido)}</b></span>
          {A.comecou ? <span>Deveria estar em <b>{money(R.esperado)}</b> hoje</span> : <span>Meta <b>{money(A.metaAno)}</b></span>}
          <span>Faltam <b>{money(A.falta)}</b></span>
        </div>
      </section>

      <section className="card pl-card pl-falta" aria-label="Quanto falta no ano">
        <div className="pl-eyebrow">{A.mesesRestantes} {A.mesesRestantes === 1 ? "mês" : "meses"} pela frente</div>
        <div className="pl-titulo">Para bater o ano</div>
        <div className="pl-gigante">
          {A.falta > 0 ? <Dinheiro v={A.faltaPorMes} classe="pl-n2" /> : <span className="pl-n2">Ano batido</span>}
        </div>
        <div className="pl-linha-sub">{A.falta > 0 ? "por mês, em média, no que resta do ano" : `${money(A.vendido - A.metaAno)} acima da meta do ano`}</div>
        <div className="pl-forte">A falta de cada mês fechado é somada à meta dos meses seguintes.</div>
        <div className="pl-rodape">
          {A.comecou ? <span>Se continuar assim <b>{money(A.previsao)}</b> {A.metaAno ? `(${pct(A.previsao / A.metaAno)})` : ""}</span> : <span>O ano ainda não começou</span>}
        </div>
      </section>

      <section className="card glass tbl" aria-label="Meses do ano">
        <div className="ttl">Mês a mês</div>
        <div className="mut" style={{ marginTop: 3 }}>Meta recalculada (base + falta dos meses anteriores) · clique para abrir o mês</div>
        <div className="ano-meses">
          {A.meses.map((m) => {
            const p = m.meta ? m.vendido / m.meta : 0;
            const status = m.estado === "futuro" ? "futuro" : m.vendido >= m.meta ? "batida" : m.estado === "fechado" ? "faltou" : "andamento";
            return (
              <Link key={m.mes} href={`${marca.base}/?mes=${m.mes}`.replace("//", "/")} className={`ano-mes ${m.estado}`}>
                <div className="ano-mes-topo"><b>{ABREV(m.nome)}</b><span className={`ano-st ${status}`}>{{ futuro: "a vir", batida: "batida", faltou: "faltou", andamento: "em curso" }[status]}</span></div>
                <div className="ano-vend">{money(m.vendido)}</div>
                <div className="ano-meta">de {money(m.meta)}{m.recalculada ? <em> · +{money(m.meta - m.base)}</em> : null}</div>
                <div className="ano-barras" aria-hidden="true">
                  <i className="mt" style={{ height: `${(m.meta / mx) * 100}%` }} />
                  <i className="vd" style={{ height: `${(m.vendido / mx) * 100}%` }} />
                </div>
                <div className="ano-pct">{m.estado === "futuro" ? "–" : pct(p)} · {m.contratos} contrato{m.contratos === 1 ? "" : "s"}</div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
