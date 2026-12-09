import { notFound } from "next/navigation";
import { ProdutoTela } from "@/components/ProdutoTela";
import { painelDemo } from "@/lib/carregarDemo";
import { PRODUTO_SLUG } from "@/lib/produtos";
import { Moldura } from "@/components/Moldura";
import { rodapeDemo } from "@/components/RodapeDemo";

export default async function DemoProduto({ params, searchParams }: { params: Promise<{ produto: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { produto } = await params;
  const { mes } = await searchParams;
  const nome = PRODUTO_SLUG[produto as keyof typeof PRODUTO_SLUG];
  if (!nome) notFound();
  const { P, opcoes, mes: m, mesAtual } = painelDemo(mes);
  return <Moldura P={P} area={null} seletor={{ valor: m, opcoes, mesAtual }} rodape={rodapeDemo}><ProdutoTela P={P} produto={nome} /></Moldura>;
}
