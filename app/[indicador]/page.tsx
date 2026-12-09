import { notFound } from "next/navigation";
import { Detalhe } from "@/components/Detalhe";
import { DA_ROTA } from "@/components/indicadores";
import { painelDemo } from "@/lib/carregarDemo";
import { Moldura } from "@/components/Moldura";
import { rodapeDemo } from "@/components/RodapeDemo";

export default async function DemoIndicador({ params, searchParams }: { params: Promise<{ indicador: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { indicador } = await params;
  const { mes } = await searchParams;
  const k = DA_ROTA[indicador];
  if (!k) notFound();
  const { P, opcoes, mes: m, mesAtual } = painelDemo(mes);
  return <Moldura P={P} area={null} seletor={{ valor: m, opcoes, mesAtual }} rodape={rodapeDemo}><Detalhe P={P} k={k} /></Moldura>;
}
