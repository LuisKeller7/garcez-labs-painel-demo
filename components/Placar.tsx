"use client";
// Placar do mês (topo da Visão geral). Pedido do Luís em 07/12/2026, para o João: números bem grandes,
// o ritmo como etiqueta discreta (verde no ritmo, coral abaixo) e a barra com o ponto onde deveríamos estar hoje.
// Sempre o mês inteiro (o período do topo vale para os gráficos de baixo). Contas: docs/metricas.md §3 e §4.

import { money, num, pct } from "@/lib/formato";
import type { Painel } from "@/lib/painel";
import Link from "next/link";
import { usePeriodo } from "./Casca";
import { slugDoProduto } from "@/lib/produtos";
import { PRODUTOS_DASH } from "@/lib/metricas/meta.ts";
import { useTween } from "./ui";
import { nomeDe, useMarca } from "./marca";

const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** R$ grande: número enorme + unidade menor ("60" + "mil"). */
function Dinheiro({ v, classe }: { v: number; classe: string }) {
  const a = Math.abs(v);
  const [n, u] = a >= 1e6 ? [num(a / 1e6, a % 1e6 ? 2 : 0), "mi"] : a >= 1e3 ? [num(a / 1e3, a % 1e3 >= 100 ? 1 : 0), "mil"] : [num(a), ""];
  return <span className={classe}><small>R$</small>{n}{u ? <small>{u}</small> : null}</span>;
}

function Anel({ v }: { v: number }) {
  const r = 52, c = 2 * Math.PI * r, f = Math.min(1, Math.max(0, v));
  return (
    <svg className="pl-anel" viewBox="0 0 128 128" aria-hidden="true">
      <defs><linearGradient id="anelGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: "var(--acento)" }} /><stop offset="1" style={{ stopColor: "var(--acento-2)" }} /></linearGradient></defs>
      <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="10" />
      <circle cx="64" cy="64" r={r} fill="none" stroke="var(--gold)" strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 64 64)" style={{ transition: "stroke-dasharray 1s var(--ease)" }} />
    </svg>
  );
}

export function Placar({ P }: { P: Painel }) {
  const M = P.meta, R = P.ritmoHoje, total = M.meta.total;
  const { href } = usePeriodo();
  const marca = useMarca();
  const vendido = useTween(M.arrMeta);
  const ganhos = PRODUTOS_DASH.reduce((s, p) => s + M.produtos[p].contratos, 0);
  const dataHoje = new Date(`${P.hoje}T12:00:00Z`);
  const hojeTxt = `${SEMANA[dataHoje.getUTCDay()]}, ${P.hoje.slice(8, 10)}/${P.hoje.slice(5, 7)}`;
  const faltam = (["A3", "Agency Club"] as const).filter((p) => M.produtos[p].contratosFaltam > 0).map((p) => `${M.produtos[p].contratosFaltam} ${nomeDe(marca, p)}`);
  const esperadoPct = total ? Math.min(1, R.esperado / total) : 0;
  const E = P.estado; // "atual" | "fechado" | "futuro"
  const inicio = `${P.mes.slice(5, 7)}/${P.mes.slice(0, 4)}`;
  const pilula = E === "atual"
    ? { cls: R.noRitmo ? "ok" : "baixo", txt: R.noRitmo ? `No ritmo · ${money(R.diferenca)} à frente` : `Abaixo do ritmo · ${money(-R.diferenca)} atrás` }
    : E === "fechado"
      ? (M.falta > 0 ? { cls: "baixo", txt: `Mês fechado · faltaram ${money(M.falta)}` } : { cls: "ok", txt: `Meta batida · ${money(M.arrMeta - total)} acima` })
      : { cls: "neutro", txt: `Começa em 01/${inicio}` };

  return (
    <>
      <section className="card pl-card pl-meta" aria-label="Meta do mês">
        <div className="pl-topo">
          <div>
            <div className="pl-eyebrow">Meta do mês · {money(total)}{P.metaRecalculada ? ` · base ${money(P.metaBase)} + falta anterior` : M.meta.padrao ? " (padrão)" : ""}</div>
            <div className="pl-titulo">Vendido em {P.rotuloMes.split(" ")[0]}</div>
          </div>
          <div className="pl-anel-box">
            <Anel v={M.pctMeta ?? 0} />
            <div className="pl-anel-txt"><b>{M.pctMeta == null ? "–" : pct(M.pctMeta)}</b><span>da meta</span></div>
          </div>
        </div>

        <div className="pl-gigante">
          <Dinheiro v={vendido} classe="pl-n1" />
          <span className="pl-de">/ {money(total)}</span>
        </div>
        <div className="pl-linha-sub">{ganhos} contrato{ganhos === 1 ? "" : "s"}{M.arrOutros > 0 ? ` · + ${money(M.arrOutros)} em outros produtos (fora da meta)` : ""}</div>

        <span className={`pl-pilula ${pilula.cls}`} role="status"><i />{pilula.txt}</span>

        <div className="pl-trilho" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (M.pctMeta ?? 0) * 100)}%` }} />
          {E === "atual" ? <b style={{ left: `${esperadoPct * 100}%` }} title="Onde deveríamos estar hoje" /> : null}
        </div>
        <div className="pl-rodape">
          <span>Vendido <b>{money(M.arrMeta)}</b></span>
          {E === "atual" ? <span>Deveria estar em <b>{money(R.esperado)}</b> hoje</span> : <span>Meta <b>{money(total)}</b></span>}
          <span>Faltam <b>{money(M.falta)}</b></span>
        </div>
      </section>

      <section className="card pl-card pl-falta" aria-label="Quanto falta">
        <div className="pl-eyebrow">{E === "atual" ? `Hoje · ${hojeTxt}` : E === "fechado" ? "Mês fechado" : `Começa em 01/${inicio}`}</div>
        <div className="pl-titulo">{E === "fechado" ? "Resultado do mês" : "Para bater a meta"}</div>
        <div className="pl-gigante">
          {/* Pedido do Luís em 08/12/2026: o número grande é o total que falta no mês (não mais o valor por dia útil). */}
          {M.falta > 0 ? <Dinheiro v={M.falta} classe="pl-n2" /> : <span className="pl-n2">Meta batida</span>}
        </div>
        <div className="pl-linha-sub">
          {E === "fechado"
            ? (M.falta > 0 ? `faltaram para a meta · fechou em ${M.pctMeta == null ? "–" : pct(M.pctMeta)}` : `${money(M.arrMeta - total)} acima da meta`)
            : M.falta > 0 ? `faltam para a meta de ${money(total)} · ${M.diasUteisRestantes} dia${M.diasUteisRestantes === 1 ? "" : "s"} úte${M.diasUteisRestantes === 1 ? "il" : "is"} ${E === "futuro" ? "no mês" : "restantes"}` : `${money(M.arrMeta - total)} acima da meta`}
        </div>
        {faltam.length ? <div className="pl-forte">{E === "fechado" ? "Faltaram" : "Faltam"} <b>{faltam.join(" + ")}</b></div> : null}

        <div className="pl-prods">
          {PRODUTOS_DASH.map((p) => {
            const x = M.produtos[p];
            const temMeta = p === "A3" || p === "Agency Club";
            return (
              <Link className="pl-prod" key={p} href={href(`/produto/${slugDoProduto(p)}`)} title={`Abrir ${nomeDe(marca, p)}: quem fechou e quem está em aberto`}>
                <div className="pl-prod-topo"><span>{nomeDe(marca, p)}</span><em>{temMeta ? `${x.contratos} de ${x.metaContratos}` : `${x.contratos} · sem meta`}</em></div>
                <Dinheiro v={x.arr} classe="pl-n3" />
                {temMeta ? <div className="pl-mini"><i style={{ width: `${x.metaValor ? Math.min(100, (x.arr / x.metaValor) * 100) : 0}%` }} /></div> : null}
                <div className="pl-abrir">{P.produtos[p].abertos.length} em aberto · ver detalhes →</div>
              </Link>
            );
          })}
        </div>
        <div className="pl-rodape">
          {E === "atual" ? <>
            <span>Se continuar assim <b>{money(M.previsaoRitmo)}</b> {total ? `(${pct(M.previsaoRitmo / total)})` : ""}</span>
            <span>Pipeline <b>{money(M.previsaoPipeline)}</b></span>
          </> : E === "fechado"
            ? <span>{ganhos} contrato{ganhos === 1 ? "" : "s"} no mês · {M.pctMeta == null ? "–" : pct(M.pctMeta)} da meta</span>
            : <span>Pipeline com fechamento no mês <b>{money(M.previsaoPipeline)}</b></span>}
        </div>
      </section>
    </>
  );
}
