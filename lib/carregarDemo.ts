import "server-only";
import { dadosDemo, DEMO_AGORA, DEMO_HOJE } from "./demo";
import { montarAno, montarPainel, opcoesDoSeletor } from "./painel";
import { mesDe } from "./metricas/datas.ts";

/** Mesma montagem do painel real, mas com os dados fictícios da demo (sem login, sem banco). */
export function painelDemo(pedido?: string) {
  const mesAtual = mesDe(DEMO_HOJE);
  const opcoes = opcoesDoSeletor(mesAtual);
  const mes = pedido && opcoes.some((o) => o.v === pedido) ? pedido : mesAtual;
  return { P: montarPainel(dadosDemo(), mes, DEMO_HOJE, DEMO_AGORA), opcoes, mes, mesAtual };
}

export function anoDemo(ano: number) {
  return { A: montarAno(dadosDemo(), ano, DEMO_HOJE, DEMO_AGORA), ...painelDemo() };
}
