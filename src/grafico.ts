// grafico.ts — assets/grafico.svg gerado pelo próprio código a partir
// dos números reais da demo. Determinístico byte a byte: mesma entrada,
// mesmo SVG (sem datas, sem aleatoriedade). O desenho é a prancheta da
// portaria: barras como crachás pendurados no quadro de chaves.

import { executarDemo } from "./demo.ts";

function escapar(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

interface Barra {
  rotulo: string;
  valor: number;
  cor: string;
}

export function gerarGrafico(): string {
  const r = executarDemo();
  const s = r.resumo;
  const barras: Barra[] = [
    { rotulo: "vuln crítica", valor: s.vulnPorSeveridade.critica, cor: "#b3261e" },
    { rotulo: "vuln alta", valor: s.vulnPorSeveridade.alta, cor: "#d35400" },
    { rotulo: "vuln média", valor: s.vulnPorSeveridade.media, cor: "#c98a00" },
    { rotulo: "vuln baixa", valor: s.vulnPorSeveridade.baixa, cor: "#8a7d3b" },
    { rotulo: "major vencido", valor: s.major, cor: "#b3261e" },
    { rotulo: "minor p/ renovar", valor: s.minor, cor: "#c98a00" },
    { rotulo: "patch (carimbo)", valor: s.patch, cor: "#2f5d8a" },
    { rotulo: "em dia", valor: s.emDia, cor: "#2e7d4f" },
  ];
  const maximo = Math.max(...barras.map((b) => b.valor), 1);
  const larguraBarra = 64;
  const vao = 22;
  const x0 = 70;
  const yBase = 372;
  const alturaMax = 210;

  const partes: string[] = [];
  partes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="460" viewBox="0 0 820 460" role="img" aria-label="Gráfico da demo do ARA 708">`,
  );
  // parede da portaria + prancheta de papel pautado
  partes.push(`<rect width="820" height="460" fill="#5b6650"/>`);
  partes.push(`<rect x="34" y="26" width="752" height="408" rx="6" fill="#f4ecd8"/>`);
  partes.push(`<rect x="34" y="26" width="752" height="408" rx="6" fill="none" stroke="#8a7a55" stroke-width="3"/>`);
  // presilha da prancheta
  partes.push(`<rect x="368" y="12" width="84" height="34" rx="8" fill="#9aa0a6" stroke="#5f6368" stroke-width="2"/>`);
  partes.push(`<circle cx="410" cy="29" r="7" fill="#5f6368"/>`);
  for (let y = 118; y < 420; y += 28) {
    partes.push(`<line x1="52" y1="${y}" x2="768" y2="${y}" stroke="#c9d4e4" stroke-width="1"/>`);
  }
  partes.push(
    `<text x="70" y="66" font-family="Georgia, serif" font-size="27" font-weight="bold" fill="#2e3b2a">Portaria 708 — livro de ocorrências da demo</text>`,
  );
  partes.push(
    `<text x="70" y="92" font-family="monospace" font-size="14" fill="#5a5340">${escapar(r.projeto.nome)}@${escapar(r.projeto.versao)} · ${s.declaradas} declaradas · ${s.instaladas} no lock · score ${s.score}/100 (nota ${s.nota})</text>`,
  );

  barras.forEach((b, i) => {
    const x = x0 + i * (larguraBarra + vao);
    const h = Math.round((b.valor / maximo) * alturaMax);
    const y = yBase - h;
    // crachá: corpo + furo da presilha + faixa
    partes.push(`<rect x="${x}" y="${y}" width="${larguraBarra}" height="${h}" rx="7" fill="${b.cor}"/>`);
    partes.push(`<rect x="${x}" y="${y}" width="${larguraBarra}" height="16" rx="7" fill="#ffffff" opacity="0.28"/>`);
    partes.push(`<circle cx="${x + larguraBarra / 2}" cy="${y + 8}" r="4" fill="#f4ecd8"/>`);
    partes.push(
      `<text x="${x + larguraBarra / 2}" y="${y - 10}" text-anchor="middle" font-family="monospace" font-size="19" font-weight="bold" fill="#2e3b2a">${b.valor}</text>`,
    );
    const palavras = b.rotulo.split(" ");
    palavras.forEach((palavra, j) => {
      partes.push(
        `<text x="${x + larguraBarra / 2}" y="${yBase + 20 + j * 15}" text-anchor="middle" font-family="monospace" font-size="12" fill="#4a4433">${escapar(palavra)}</text>`,
      );
    });
  });
  partes.push(`<line x1="52" y1="${yBase}" x2="768" y2="${yBase}" stroke="#8a7a55" stroke-width="2"/>`);
  // carimbo do veredito
  partes.push(
    `<g transform="rotate(-7 668 96)"><rect x="576" y="72" width="184" height="46" rx="6" fill="none" stroke="#b3261e" stroke-width="3"/><text x="668" y="103" text-anchor="middle" font-family="monospace" font-size="21" font-weight="bold" fill="#b3261e">SCORE ${s.score} · ${s.nota}</text></g>`,
  );
  partes.push(`</svg>`);
  return partes.join("\n") + "\n";
}
