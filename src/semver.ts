// semver.ts — semver de verdade (semver.org), só stdlib.
//
// parse/compare com precedência de pré-lançamento e ranges no estilo npm:
// exatas, ^, ~, >=, >, <=, <, curingas (1.x, 1.2.x, *), intervalos com
// hífen ("1.2.3 - 2.3.4"), união com "||" e comparadores parciais
// (^1.2, ~1, >=1.2). Nada de rede, nada de dependência.

export interface Versao {
  major: number;
  minor: number;
  patch: number;
  /** identificadores de pré-lançamento, ex.: ["rc", "1"] */
  pre: string[];
  original: string;
}

const RE_VERSAO =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

/** Faz parse de uma versão completa ("1.2.3", "v1.2.3-rc.1+build"). */
export function parseVersao(texto: string): Versao | null {
  const m = RE_VERSAO.exec(String(texto).trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] ? m[4].split(".") : [],
    original: String(texto).trim(),
  };
}

export function formatarVersao(v: Versao): string {
  const base = `${v.major}.${v.minor}.${v.patch}`;
  return v.pre.length ? `${base}-${v.pre.join(".")}` : base;
}

function compararPre(a: string[], b: string[]): number {
  // Sem pré-lançamento > com pré-lançamento (1.0.0 > 1.0.0-rc.1).
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (i >= a.length) return -1; // menos identificadores = menor
    if (i >= b.length) return 1;
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) return Number(x) < Number(y) ? -1 : 1;
    if (nx) return -1; // numérico < alfanumérico
    if (ny) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

/** Compara duas versões: -1, 0 ou 1 (precedência semver, build ignorado). */
export function compararVersoes(a: Versao, b: Versao): number {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
  return compararPre(a.pre, b.pre);
}

export type TipoAtualizacao = "major" | "minor" | "patch" | "nenhuma";

/**
 * Classifica o salto da versão instalada para a mais recente do snapshot:
 * major/minor/patch, ou "nenhuma" se já está em dia (ou à frente).
 */
export function classificarAtualizacao(
  atual: Versao,
  maisRecente: Versao,
): TipoAtualizacao {
  if (compararVersoes(maisRecente, atual) <= 0) return "nenhuma";
  if (maisRecente.major !== atual.major) return "major";
  if (maisRecente.minor !== atual.minor) return "minor";
  return "patch";
}

// --- ranges ---------------------------------------------------------------

interface Parcial {
  partes: (number | null)[]; // [major, minor, patch], null = curinga/ausente
  pre: string[];
}

function parseParcial(texto: string): Parcial | null {
  const limpo = texto.trim().replace(/^v/, "").split("+")[0];
  const corte = limpo.indexOf("-");
  const base = corte === -1 ? limpo : limpo.slice(0, corte);
  const preTexto = corte === -1 ? undefined : limpo.slice(corte + 1);
  const pedacos = base.split(".");
  if (pedacos.length > 3) return null;
  const partes: (number | null)[] = [];
  for (let i = 0; i < 3; i++) {
    const p = pedacos[i];
    if (p === undefined || p === "x" || p === "X" || p === "*") {
      partes.push(null);
    } else if (/^\d+$/.test(p)) {
      partes.push(Number(p));
    } else {
      return null;
    }
  }
  // curinga no meio invalida o resto (1.x.3 vira 1.x.x, como no npm)
  let viuCuringa = false;
  for (let i = 0; i < 3; i++) {
    if (partes[i] === null) viuCuringa = true;
    else if (viuCuringa) partes[i] = null;
  }
  return { partes, pre: preTexto ? preTexto.split(".") : [] };
}

function versaoDe(partes: (number | null)[], pre: string[] = []): Versao {
  return {
    major: partes[0] ?? 0,
    minor: partes[1] ?? 0,
    patch: partes[2] ?? 0,
    pre,
    original: "",
  };
}

/** Um comparador isolado: "^1.2.3", "~1", ">=2.0.0", "1.2.x", "=1.0.0"… */
function satisfazComparador(v: Versao, comparador: string): boolean {
  const m = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(comparador.trim());
  if (!m) return false;
  const op = m[1] ?? "";
  const parcial = parseParcial(m[2]);
  if (!parcial) return false;
  const [M, mn, p] = parcial.partes;

  if (M === null) return true; // *, x, >=* …
  const piso = versaoDe(parcial.partes, parcial.pre);

  switch (op) {
    case "":
    case "=": {
      if (mn === null) return v.major === M;
      if (p === null) return v.major === M && v.minor === mn;
      return compararVersoes(v, piso) === 0;
    }
    case "^": {
      // Compatível: não muda o primeiro componente não-zero à esquerda.
      if (compararVersoes(v, piso) < 0) return false;
      if (M > 0) return v.major === M;
      if (mn === null) return v.major === 0;
      if (mn > 0) return v.major === 0 && v.minor === mn;
      if (p === null) return v.major === 0 && v.minor === 0;
      return v.major === 0 && v.minor === 0 && v.patch === p;
    }
    case "~": {
      if (compararVersoes(v, piso) < 0) return false;
      if (mn === null) return v.major === M;
      return v.major === M && v.minor === mn;
    }
    case ">=":
      return compararVersoes(v, piso) >= 0;
    case "<=": {
      if (mn === null) return v.major <= M;
      if (p === null)
        return v.major < M || (v.major === M && v.minor <= mn);
      return compararVersoes(v, piso) <= 0;
    }
    case ">": {
      if (mn === null) return v.major > M;
      if (p === null)
        return v.major > M || (v.major === M && v.minor > mn);
      return compararVersoes(v, piso) > 0;
    }
    case "<": {
      // <1.2 significa <1.2.0; <1 significa <1.0.0 (piso já zerado).
      return compararVersoes(v, piso) < 0;
    }
    default:
      return false;
  }
}

/**
 * A versão satisfaz o range (estilo npm)? Suporta "||", AND por espaço e
 * intervalo com hífen. Range inválido ou tag ("latest") retorna false.
 */
export function satisfaz(versaoTexto: string, range: string): boolean {
  const v = parseVersao(versaoTexto);
  if (!v) return false;
  const texto = String(range).trim();
  if (texto === "" || texto === "*" || texto.toLowerCase() === "x") {
    return true;
  }
  return texto.split("||").some((alternativa) => {
    const alt = alternativa.trim();
    const hifen = /^(\S+)\s+-\s+(\S+)$/.exec(alt);
    if (hifen) {
      const de = parseParcial(hifen[1]);
      const ate = parseParcial(hifen[2]);
      if (!de || !ate) return false;
      if (compararVersoes(v, versaoDe(de.partes, de.pre)) < 0) return false;
      const [M, mn, p] = ate.partes;
      if (M === null) return true;
      if (mn === null) return v.major <= M;
      if (p === null) return v.major < M || (v.major === M && v.minor <= mn);
      return compararVersoes(v, versaoDe(ate.partes, ate.pre)) <= 0;
    }
    // comparadores colados ao operador ou separados por espaço
    const comparadores = alt
      .replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1")
      .split(/\s+/)
      .filter(Boolean);
    return (
      comparadores.length > 0 &&
      comparadores.every((c) => satisfazComparador(v, c))
    );
  });
}

/**
 * Range "não fixada": aceita qualquer coisa que aparecer no registro —
 * "*", "latest", "x" ou só um piso sem teto (">=1.0.0"). É o crachá em
 * branco: quem chegar, entra.
 */
export function ehRangeNaoFixada(range: string): boolean {
  const texto = String(range).trim();
  if (texto === "" || texto === "*" || /^x$/i.test(texto)) return true;
  if (texto.toLowerCase() === "latest") return true;
  // só piso(s), sem nenhum teto nem trava de compatibilidade
  return texto
    .split("||")
    .every((alt) =>
      alt
        .trim()
        .split(/\s+/)
        .every((c) => /^(>=|>)/.test(c)),
    );
}

/** Range que nem passa pelo registro: git, URL, file:, link:, workspace:. */
export function ehFonteExterna(range: string): boolean {
  return /^(git\+|git:|https?:|file:|link:|workspace:|portal:|npm:)/i.test(
    String(range).trim(),
  );
}
