import { TvTela } from "@/components/TvTela";
import { painelDemo } from "@/lib/carregarDemo";

export default function DemoTv() {
  return <TvTela P={painelDemo().P} />;
}
