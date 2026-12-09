import { Casca } from "@/components/Casca";
import type { Painel } from "@/lib/painel";

/** Casca com os dados do topo e o rodapé. */
/** `area`: link para /revops ("RevOps" para o RevOps, "Metas" para quem só edita metas), ou null. */
export function Moldura({ P, area, enxuto, seletor, rodape, children }: {
  P: Painel; area: string | null; enxuto?: boolean; children: React.ReactNode;
  seletor?: { valor: string; opcoes: { v: string; rotulo: string }[]; mesAtual: string };
  rodape?: React.ReactNode;
}) {
  return (
    <Casca
      seletor={seletor}
      rotuloMes={P.rotuloMes}
      sync={P.sync}
      periodos={P.periodos.map((p) => ({ k: p.k, rotulo: p.rotulo }))}
      incompletos={P.incompletos.length}
      area={area}
      enxuto={enxuto}
      rodape={rodape ?? <>
        <span>Dados de CRM + ativações registradas · dia útil {Math.max(0, P.hojeIdx + 1)} de {P.dias.length}</span>
        <span>{P.metaRecalculada ? "Meta recalculada com a falta dos meses anteriores" : P.meta.meta.padrao ? "Meta padrão (R$ 1 mi): ainda sem meta cadastrada para este mês" : "Meta cadastrada"}</span>
      </>}
    >
      {children}
    </Casca>
  );
}
