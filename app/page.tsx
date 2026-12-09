import { VisaoAno } from "@/components/VisaoAno";
import { VisaoGeral } from "@/components/VisaoGeral";
import { anoDemo, painelDemo } from "@/lib/carregarDemo";
import { Moldura } from "@/components/Moldura";
import { rodapeDemo } from "@/components/RodapeDemo";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string }> }) {
  const { mes, ano } = await searchParams;
  if (ano === "2027") {
    const { A, P, opcoes, mesAtual } = anoDemo(2027);
    return <Moldura P={P} area={null} seletor={{ valor: "ano-2027", opcoes, mesAtual }} rodape={rodapeDemo}><VisaoAno A={A} /></Moldura>;
  }
  const { P, opcoes, mes: m, mesAtual } = painelDemo(mes);
  return <Moldura P={P} area={null} seletor={{ valor: m, opcoes, mesAtual }} rodape={rodapeDemo}><VisaoGeral P={P} /></Moldura>;
}
