// Datas no fuso America/Sao_Paulo (CLAUDE.md, regra 4).
// "Dia" = "AAAA-MM-DD" local. "Mês" = "AAAA-MM".

const FUSO = "America/Sao_Paulo";
const fmtDia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false });

/** Dia local de um instante (ISO UTC ou Date). null se vazio/inválido. */
export function diaLocal(v: string | Date | null | undefined): string | null {
  if (!v) return null;
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return null;
  return fmtDia.format(d);
}

export const horaLocal = (v: string | Date) => fmtHora.format(typeof v === "string" ? new Date(v) : v);

export const mesDe = (dia: string) => dia.slice(0, 7);

/** "2027-01" → "2027-01-01" (formato da coluna metas.mes) */
export const inicioDoMes = (mes: string) => `${mes}-01`;

const utc = (dia: string) => new Date(`${dia}T12:00:00Z`);
const diaDaSemana = (dia: string) => utc(dia).getUTCDay(); // 0 dom … 6 sáb
export const ehDiaUtil = (dia: string) => {
  const s = diaDaSemana(dia);
  return s >= 1 && s <= 5;
};

/** Todos os dias do mês, em ordem. */
export function diasDoMes(mes: string): string[] {
  const [a, m] = mes.split("-").map(Number);
  const n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`);
}

/** Dias úteis (seg a sex) do mês. Feriados não entram (fora desta fase). */
export const diasUteis = (mes: string) => diasDoMes(mes).filter(ehDiaUtil);

/**
 * Índice do dia útil a que um dia pertence (para os gráficos "por dia útil").
 * Sábado e domingo caem na sexta anterior; se o mês começa no fim de semana, na primeira segunda.
 * -1 se o dia não é do mês.
 */
export function indiceDiaUtil(dia: string, uteis: string[]): number {
  if (!uteis.length || mesDe(dia) !== mesDe(uteis[0])) return -1;
  let idx = -1;
  for (let i = 0; i < uteis.length && uteis[i] <= dia; i++) idx = i;
  return idx === -1 ? 0 : idx;
}

export type Periodo = { k: string; rotulo: string; intervalo: string; indices: number[] };

/** Semana 1, Semana 2, … (seg a sex dentro do mês) e o Mês inteiro. */
export function periodos(mes: string): Periodo[] {
  const uteis = diasUteis(mes);
  const semanas: number[][] = [];
  uteis.forEach((d, i) => {
    if (i === 0 || diaDaSemana(d) === 1) semanas.push([]);
    semanas[semanas.length - 1].push(i);
  });
  const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const rng = (ix: number[]) => {
    const a = uteis[ix[0]], b = uteis[ix[ix.length - 1]];
    return a.slice(5, 7) === b.slice(5, 7) ? `${a.slice(8, 10)}–${dm(b)}` : `${dm(a)}–${dm(b)}`;
  };
  const lista: Periodo[] = semanas.map((ix, n) => ({ k: `s${n + 1}`, rotulo: `Semana ${n + 1}`, intervalo: rng(ix), indices: ix }));
  lista.push({ k: "mes", rotulo: "Mês", intervalo: uteis.length ? rng(uteis.map((_, i) => i)) : "", indices: uteis.map((_, i) => i) });
  return lista;
}

/** Dias úteis já passados no mês, contando hoje (se hoje é útil). Mês passado = todos; futuro = 0. */
export function diasUteisPassados(mes: string, hoje: string): number {
  return diasUteis(mes).filter((d) => d <= hoje).length;
}

/** Dias úteis restantes no mês, contando hoje. */
export function diasUteisRestantes(mes: string, hoje: string): number {
  return diasUteis(mes).filter((d) => d >= hoje).length;
}

/** Diferença em dias corridos entre dois instantes. */
export const diasEntre = (de: string, ate: string | Date) =>
  (new Date(ate).getTime() - new Date(de).getTime()) / 86_400_000;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1];
export const rotuloMes = (mes: string) => `${nomeDoMes(mes)} de ${mes.slice(0, 4)}`;

/** "2026-12" → "2027-01" */
export function proximoMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}
