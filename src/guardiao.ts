// guardiao.ts — núcleo do ARA 708 Guardião de Dependências.
//
// Audita um projeto Node a partir de três papéis que ficam na sua mesa:
//   package.json      — quem foi convidado (dependências declaradas)
//   package-lock.json — quem realmente entrou (versões instaladas, v2/v3)
//   registro.json     — snapshot LOCAL do registro (você fornece; offline)
//   avisos.json       — base LOCAL de avisos de vulnerabilidade
//
// Nada aqui acessa a rede: atualização e vulnerabilidade são conferidas
// contra os arquivos locais que o usuário entregar, rotulados como
// snapshot/base local em toda saída.

import {
  parseVersao,
  satisfaz,
  classificarAtualizacao,
  ehRangeNaoFixada,
  ehFonteExterna,
} from "./semver.ts";
import type { TipoAtualizacao } from "./semver.ts";

export type Severidade = "critica" | "alta" | "media" | "baixa";

export const LICENCAS_PADRAO = [
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "Unlicense",
  "CC0-1.0",
  "BlueOak-1.0.0",
];

export interface DependenciaDeclarada {
  nome: string;
  range: string;
  tipo: "dependencies" | "devDependencies" | "peerDependencies" | "optionalDependencies";
}

export interface PacoteInstalado {
  nome: string;
  versao: string;
  caminho: string;
  dev: boolean;
  licenca: string | null;
}

export interface EntradaRegistro {
  maisRecente: string | null;
  licenca: string | null;
}

export interface Aviso {
  id: string;
  pacote: string;
  titulo: string;
  severidade: Severidade;
  afetadas: string;
  corrigidaEm: string | null;
}

export interface Achado {
  tipo: string;
  severidade: Severidade;
  pacote: string | null;
  detalhe: string;
}

export interface LinhaDependencia {
  nome: string;
  range: string;
  tipo: string;
  instalada: string | null;
  maisRecente: string | null;
  atualizacao: TipoAtualizacao | "sem-snapshot" | "sem-lock";
  licenca: string | null;
  vulnerabilidades: number;
  situacao: "em-dia" | "patch" | "minor" | "major" | "vulneravel" | "sem-registro";
}

export interface Relatorio {
  projeto: { nome: string; versao: string };
  fontes: { lock: boolean; registro: boolean; avisos: boolean };
  resumo: {
    declaradas: number;
    instaladas: number;
    pacotesUnicos: number;
    desatualizadas: number;
    major: number;
    minor: number;
    patch: number;
    emDia: number;
    vulnerabilidades: number;
    vulnPorSeveridade: Record<Severidade, number>;
    licencasForaDaLista: number;
    licencasDesconhecidas: number;
    duplicadas: number;
    rangesNaoFixadas: number;
    score: number;
    nota: string;
    veredito: string;
  };
  dependencias: LinhaDependencia[];
  achados: Achado[];
  duplicadas: { nome: string; versoes: string[] }[];
  vulnerabilidades: {
    id: string;
    pacote: string;
    versao: string;
    titulo: string;
    severidade: Severidade;
    afetadas: string;
    corrigidaEm: string | null;
  }[];
}

function ehObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function texto(x: unknown): string | null {
  return typeof x === "string" && x.trim() !== "" ? x.trim() : null;
}

/** Lê as dependências declaradas de um package.json já parseado. */
export function lerPackageJson(dados: unknown): {
  nome: string;
  versao: string;
  declaradas: DependenciaDeclarada[];
} {
  if (!ehObjeto(dados)) throw new Error("package.json inválido: esperado um objeto JSON.");
  const declaradas: DependenciaDeclarada[] = [];
  const tipos = [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ] as const;
  for (const tipo of tipos) {
    const bloco = dados[tipo];
    if (!ehObjeto(bloco)) continue;
    for (const nome of Object.keys(bloco).sort()) {
      const range = texto(bloco[nome]);
      if (range) declaradas.push({ nome, range, tipo });
    }
  }
  return {
    nome: texto(dados.name) ?? "(sem nome)",
    versao: texto(dados.version) ?? "0.0.0",
    declaradas,
  };
}

/** Nome do pacote a partir da chave do lock: node_modules/a/node_modules/@s/b → @s/b */
export function nomeDoCaminho(caminho: string): string | null {
  const marcador = "node_modules/";
  const i = caminho.lastIndexOf(marcador);
  if (i === -1) return null;
  const resto = caminho.slice(i + marcador.length);
  if (!resto) return null;
  const partes = resto.split("/");
  return partes[0].startsWith("@") && partes[1]
    ? `${partes[0]}/${partes[1]}`
    : partes[0];
}

/**
 * Lê um package-lock.json v2/v3 (campo "packages"). Também aceita o
 * formato v1 ("dependencies" em árvore) como cortesia.
 */
export function lerLock(dados: unknown): PacoteInstalado[] {
  if (!ehObjeto(dados)) throw new Error("package-lock.json inválido: esperado um objeto JSON.");
  const instalados: PacoteInstalado[] = [];
  if (ehObjeto(dados.packages)) {
    for (const caminho of Object.keys(dados.packages).sort()) {
      if (caminho === "") continue; // a raiz é o próprio projeto
      const entrada = dados.packages[caminho];
      if (!ehObjeto(entrada)) continue;
      const nome = nomeDoCaminho(caminho) ?? texto(entrada.name);
      const versao = texto(entrada.version);
      if (!nome || !versao) continue;
      instalados.push({
        nome,
        versao,
        caminho,
        dev: entrada.dev === true,
        licenca: texto(entrada.license),
      });
    }
    return instalados;
  }
  if (ehObjeto(dados.dependencies)) {
    const andar = (bloco: Record<string, unknown>, prefixo: string) => {
      for (const nome of Object.keys(bloco).sort()) {
        const entrada = bloco[nome];
        if (!ehObjeto(entrada)) continue;
        const versao = texto(entrada.version);
        const caminho = `${prefixo}node_modules/${nome}`;
        if (versao) {
          instalados.push({
            nome,
            versao,
            caminho,
            dev: entrada.dev === true,
            licenca: texto(entrada.license),
          });
        }
        if (ehObjeto(entrada.dependencies)) andar(entrada.dependencies, `${caminho}/`);
      }
    };
    andar(dados.dependencies, "");
    return instalados;
  }
  throw new Error('package-lock.json sem campo "packages" (v2/v3) nem "dependencies" (v1).');
}

/**
 * Normaliza o snapshot local do registro. Formatos aceitos:
 *   { "pacotes": { "express": { "maisRecente": "4.21.2", "licenca": "MIT" } } }
 *   { "express": "4.21.2" }  ou  { "express": { "latest": "…", "license": "…" } }
 */
export function lerRegistro(dados: unknown): Map<string, EntradaRegistro> {
  const mapa = new Map<string, EntradaRegistro>();
  if (!ehObjeto(dados)) return mapa;
  const bloco = ehObjeto(dados.pacotes) ? dados.pacotes : dados;
  for (const nome of Object.keys(bloco)) {
    const entrada = bloco[nome];
    if (typeof entrada === "string") {
      mapa.set(nome, { maisRecente: entrada, licenca: null });
    } else if (ehObjeto(entrada)) {
      mapa.set(nome, {
        maisRecente:
          texto(entrada.maisRecente) ?? texto(entrada.latest) ?? texto(entrada.versao),
        licenca: texto(entrada.licenca) ?? texto(entrada.license),
      });
    }
  }
  return mapa;
}

const SEVERIDADES: Severidade[] = ["critica", "alta", "media", "baixa"];

function normalizarSeveridade(x: unknown): Severidade {
  const s = String(x ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (s.startsWith("crit")) return "critica";
  if (s.startsWith("alt") || s === "high") return "alta";
  if (s.startsWith("med") || s === "moderate" || s === "medium") return "media";
  return "baixa";
}

/** Normaliza a base local de avisos: lista, ou { "avisos": [...] }. */
export function lerAvisos(dados: unknown): Aviso[] {
  const lista = Array.isArray(dados)
    ? dados
    : ehObjeto(dados) && Array.isArray(dados.avisos)
      ? dados.avisos
      : [];
  const avisos: Aviso[] = [];
  for (const item of lista) {
    if (!ehObjeto(item)) continue;
    const pacote = texto(item.pacote) ?? texto(item.package) ?? texto(item.nome);
    const afetadas =
      texto(item.afetadas) ?? texto(item.affected) ?? texto(item.range);
    if (!pacote || !afetadas) continue;
    avisos.push({
      id: texto(item.id) ?? `AVISO-${avisos.length + 1}`,
      pacote,
      titulo: texto(item.titulo) ?? texto(item.title) ?? "vulnerabilidade conhecida",
      severidade: normalizarSeveridade(item.severidade ?? item.severity),
      afetadas,
      corrigidaEm:
        texto(item.corrigidaEm) ?? texto(item.fixedIn) ?? texto(item.corrigida),
    });
  }
  return avisos;
}

/**
 * Licença (expressão SPDX simples) dentro da allowlist?
 * "MIT OR GPL-3.0" passa se um lado passa; "MIT AND GPL-3.0" exige todos.
 * Retorna null quando não há licença declarada.
 */
export function licencaPermitida(
  licenca: string | null,
  permitidas: string[],
): boolean | null {
  if (!licenca) return null;
  const limpa = licenca.replace(/[()]/g, " ").trim();
  if (/^(UNLICENSED|SEE LICENSE.*)$/i.test(limpa)) return false;
  const lista = new Set(permitidas.map((l) => l.toLowerCase()));
  const lados = limpa.split(/\s+OR\s+/i);
  return lados.some((lado) =>
    lado
      .split(/\s+AND\s+/i)
      .map((p) => p.trim().replace(/\s+WITH\s+.+$/i, ""))
      .every((p) => lista.has(p.toLowerCase())),
  );
}

export interface EntradaAuditoria {
  packageJson: unknown;
  lock?: unknown | null;
  registro?: unknown | null;
  avisos?: unknown | null;
  licencasPermitidas?: string[];
}

/**
 * A auditoria da portaria. Score determinístico 0–100 (começa em 100):
 *   vuln crítica −15, alta −9, média −5, baixa −2 (teto −45)
 *   atualização major −3 (teto −12), minor −1 (teto −6), patch −1 (teto −3)
 *   licença fora da lista −5 (teto −15), desconhecida −2 (teto −6)
 *   versão duplicada −2 (teto −6), range não fixada −2 (teto −6)
 *   lock ausente −12, dependência fora do lock −4 (teto −12),
 *   instalada fora do range declarado −6 (teto −12)
 */
export function auditar(entrada: EntradaAuditoria): Relatorio {
  const projeto = lerPackageJson(entrada.packageJson);
  const temLock = entrada.lock != null;
  const instalados = temLock ? lerLock(entrada.lock) : [];
  const registro = lerRegistro(entrada.registro ?? null);
  const avisos = lerAvisos(entrada.avisos ?? null);
  const permitidas = entrada.licencasPermitidas ?? LICENCAS_PADRAO;

  const achados: Achado[] = [];
  const porNome = new Map<string, PacoteInstalado[]>();
  for (const p of instalados) {
    const lista = porNome.get(p.nome) ?? [];
    lista.push(p);
    porNome.set(p.nome, lista);
  }
  // Instalação "principal": a do topo (node_modules/<nome>), senão a primeira.
  const principal = (nome: string): PacoteInstalado | null => {
    const lista = porNome.get(nome);
    if (!lista?.length) return null;
    return lista.find((p) => p.caminho === `node_modules/${nome}`) ?? lista[0];
  };

  if (!temLock) {
    achados.push({
      tipo: "lock-ausente",
      severidade: "alta",
      pacote: null,
      detalhe:
        "sem package-lock.json: a portaria não sabe quem realmente entrou (versões não travadas).",
    });
  }

  // Vulnerabilidades: toda instalação única nome@versão × base local.
  const vulnerabilidades: Relatorio["vulnerabilidades"] = [];
  const vulnPorPacote = new Map<string, number>();
  const vistos = new Set<string>();
  for (const p of instalados) {
    const chave = `${p.nome}@${p.versao}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    for (const aviso of avisos) {
      if (aviso.pacote !== p.nome) continue;
      if (!satisfaz(p.versao, aviso.afetadas)) continue;
      vulnerabilidades.push({
        id: aviso.id,
        pacote: p.nome,
        versao: p.versao,
        titulo: aviso.titulo,
        severidade: aviso.severidade,
        afetadas: aviso.afetadas,
        corrigidaEm: aviso.corrigidaEm,
      });
      vulnPorPacote.set(p.nome, (vulnPorPacote.get(p.nome) ?? 0) + 1);
      achados.push({
        tipo: "vulnerabilidade",
        severidade: aviso.severidade,
        pacote: p.nome,
        detalhe: `${aviso.id}: ${p.nome}@${p.versao} — ${aviso.titulo} (afetadas: ${aviso.afetadas}${aviso.corrigidaEm ? `; corrigida em ${aviso.corrigidaEm}` : ""}).`,
      });
    }
  }
  vulnerabilidades.sort(
    (a, b) =>
      SEVERIDADES.indexOf(a.severidade) - SEVERIDADES.indexOf(b.severidade) ||
      a.pacote.localeCompare(b.pacote),
  );

  // Licenças de tudo que entrou (único por nome@versão).
  let licencasFora = 0;
  let licencasDesconhecidas = 0;
  const licencaVista = new Set<string>();
  for (const p of instalados) {
    const chave = `${p.nome}@${p.versao}`;
    if (licencaVista.has(chave)) continue;
    licencaVista.add(chave);
    const licenca = p.licenca ?? registro.get(p.nome)?.licenca ?? null;
    const ok = licencaPermitida(licenca, permitidas);
    if (ok === null) {
      licencasDesconhecidas++;
      achados.push({
        tipo: "licenca-desconhecida",
        severidade: "baixa",
        pacote: p.nome,
        detalhe: `${p.nome}@${p.versao} entrou sem licença declarada no lock nem no snapshot.`,
      });
    } else if (!ok) {
      licencasFora++;
      achados.push({
        tipo: "licenca-fora-da-lista",
        severidade: /AGPL|GPL/i.test(licenca ?? "") ? "alta" : "media",
        pacote: p.nome,
        detalhe: `${p.nome}@${p.versao} tem licença ${licenca}, fora da allowlist (${permitidas.join(", ")}).`,
      });
    }
  }

  // Versões duplicadas no lock (o mesmo visitante com dois crachás).
  const duplicadas: Relatorio["duplicadas"] = [];
  for (const nome of [...porNome.keys()].sort()) {
    const versoes = [...new Set(porNome.get(nome)!.map((p) => p.versao))].sort();
    if (versoes.length > 1) {
      duplicadas.push({ nome, versoes });
      achados.push({
        tipo: "versao-duplicada",
        severidade: "baixa",
        pacote: nome,
        detalhe: `${nome} aparece em ${versoes.length} versões no lock: ${versoes.join(", ")}.`,
      });
    }
  }

  // Livro de visitas: uma linha por dependência declarada.
  const dependencias: LinhaDependencia[] = [];
  let major = 0;
  let minor = 0;
  let patch = 0;
  let emDia = 0;
  let rangesNaoFixadas = 0;
  let foraDoLock = 0;
  let foraDoRange = 0;

  for (const dep of projeto.declaradas) {
    const instalada = principal(dep.nome);
    const entradaRegistro = registro.get(dep.nome);
    const maisRecente = entradaRegistro?.maisRecente ?? null;
    const licenca = instalada?.licenca ?? entradaRegistro?.licenca ?? null;
    const nVuln = vulnPorPacote.get(dep.nome) ?? 0;

    if (ehFonteExterna(dep.range)) {
      achados.push({
        tipo: "fonte-externa",
        severidade: "media",
        pacote: dep.nome,
        detalhe: `${dep.nome} vem de fora do registro ("${dep.range}") — confira a procedência manualmente.`,
      });
    } else if (ehRangeNaoFixada(dep.range)) {
      rangesNaoFixadas++;
      achados.push({
        tipo: "range-nao-fixada",
        severidade: "media",
        pacote: dep.nome,
        detalhe: `${dep.nome} está com range "${dep.range}" (crachá em branco: entra o que aparecer).`,
      });
    }

    let atualizacao: LinhaDependencia["atualizacao"];
    if (!instalada) {
      atualizacao = temLock ? "sem-snapshot" : "sem-lock";
      if (temLock && !ehFonteExterna(dep.range)) {
        foraDoLock++;
        achados.push({
          tipo: "ausente-no-lock",
          severidade: "alta",
          pacote: dep.nome,
          detalhe: `${dep.nome} ("${dep.range}") está no package.json mas não aparece no lock.`,
        });
      }
    } else {
      if (!ehFonteExterna(dep.range) && !satisfaz(instalada.versao, dep.range)) {
        foraDoRange++;
        achados.push({
          tipo: "fora-do-range",
          severidade: "alta",
          pacote: dep.nome,
          detalhe: `${dep.nome}@${instalada.versao} instalado não satisfaz o range declarado "${dep.range}".`,
        });
      }
      const vInstalada = parseVersao(instalada.versao);
      const vRecente = maisRecente ? parseVersao(maisRecente) : null;
      if (vInstalada && vRecente) {
        atualizacao = classificarAtualizacao(vInstalada, vRecente);
        if (atualizacao === "major") major++;
        else if (atualizacao === "minor") minor++;
        else if (atualizacao === "patch") patch++;
        else emDia++;
        if (atualizacao !== "nenhuma") {
          achados.push({
            tipo: `atualizacao-${atualizacao}`,
            severidade: atualizacao === "major" ? "media" : "baixa",
            pacote: dep.nome,
            detalhe: `${dep.nome}@${instalada.versao} → ${maisRecente} disponível no snapshot local (salto ${atualizacao}).`,
          });
        }
      } else {
        atualizacao = "sem-snapshot";
      }
    }

    const situacao: LinhaDependencia["situacao"] =
      nVuln > 0
        ? "vulneravel"
        : atualizacao === "major" || atualizacao === "minor" || atualizacao === "patch"
          ? atualizacao
          : atualizacao === "nenhuma"
            ? "em-dia"
            : "sem-registro";

    dependencias.push({
      nome: dep.nome,
      range: dep.range,
      tipo: dep.tipo,
      instalada: instalada?.versao ?? null,
      maisRecente,
      atualizacao,
      licenca,
      vulnerabilidades: nVuln,
      situacao,
    });
  }

  const vulnPorSeveridade: Record<Severidade, number> = {
    critica: 0,
    alta: 0,
    media: 0,
    baixa: 0,
  };
  for (const v of vulnerabilidades) vulnPorSeveridade[v.severidade]++;

  const descontoVuln = Math.min(
    45,
    vulnPorSeveridade.critica * 15 +
      vulnPorSeveridade.alta * 9 +
      vulnPorSeveridade.media * 5 +
      vulnPorSeveridade.baixa * 2,
  );
  const desconto =
    descontoVuln +
    Math.min(12, major * 3) +
    Math.min(6, minor * 1) +
    Math.min(3, patch * 1) +
    Math.min(15, licencasFora * 5) +
    Math.min(6, licencasDesconhecidas * 2) +
    Math.min(6, duplicadas.length * 2) +
    Math.min(6, rangesNaoFixadas * 2) +
    (temLock ? 0 : 12) +
    Math.min(12, foraDoLock * 4) +
    Math.min(12, foraDoRange * 6);
  const score = Math.max(0, 100 - desconto);
  const nota = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "E";
  const veredito =
    score >= 90
      ? "portaria tranquila: crachás em dia"
      : score >= 75
        ? "portaria atenta: renovações de rotina"
        : score >= 60
          ? "portaria em alerta: crachás vencendo"
          : score >= 40
            ? "portaria em alerta máximo: crachás vencidos e ocorrências abertas"
            : "portaria interditada: regularizar antes de liberar a entrada";

  achados.sort(
    (a, b) =>
      SEVERIDADES.indexOf(a.severidade) - SEVERIDADES.indexOf(b.severidade) ||
      a.tipo.localeCompare(b.tipo) ||
      (a.pacote ?? "").localeCompare(b.pacote ?? ""),
  );

  return {
    projeto: { nome: projeto.nome, versao: projeto.versao },
    fontes: {
      lock: temLock,
      registro: registro.size > 0,
      avisos: avisos.length > 0,
    },
    resumo: {
      declaradas: projeto.declaradas.length,
      instaladas: instalados.length,
      pacotesUnicos: porNome.size,
      desatualizadas: major + minor + patch,
      major,
      minor,
      patch,
      emDia,
      vulnerabilidades: vulnerabilidades.length,
      vulnPorSeveridade,
      licencasForaDaLista: licencasFora,
      licencasDesconhecidas,
      duplicadas: duplicadas.length,
      rangesNaoFixadas,
      score,
      nota,
      veredito,
    },
    dependencias,
    achados,
    duplicadas,
    vulnerabilidades,
  };
}

const ROTULO_SEVERIDADE: Record<Severidade, string> = {
  critica: "CRÍTICA",
  alta: "ALTA",
  media: "MÉDIA",
  baixa: "BAIXA",
};

/** Relatório em texto puro (CLI demo/auditar), determinístico. */
export function formatarRelatorio(r: Relatorio): string {
  const linhas: string[] = [];
  linhas.push(`Projeto: ${r.projeto.nome}@${r.projeto.versao}`);
  linhas.push(
    `Fontes locais: lock ${r.fontes.lock ? "sim" : "NÃO"} · snapshot do registro ${r.fontes.registro ? "sim" : "não"} · base de avisos ${r.fontes.avisos ? "sim" : "não"} (offline, nada de rede)`,
  );
  linhas.push("");
  linhas.push("Livro de visitas (dependências declaradas):");
  for (const d of r.dependencias) {
    const cracha =
      d.situacao === "vulneravel"
        ? "OCORRÊNCIA"
        : d.situacao === "major"
          ? "CRACHÁ VENCIDO"
          : d.situacao === "minor"
            ? "RENOVAR"
            : d.situacao === "patch"
              ? "CARIMBO"
              : d.situacao === "em-dia"
                ? "EM DIA"
                : "SEM REGISTRO";
    linhas.push(
      `  ${d.nome.padEnd(18)} ${String(d.instalada ?? "—").padEnd(10)} → ${String(d.maisRecente ?? "—").padEnd(10)} [${cracha}] range ${d.range}${d.vulnerabilidades ? ` · ${d.vulnerabilidades} vuln` : ""}`,
    );
  }
  linhas.push("");
  if (r.vulnerabilidades.length) {
    linhas.push("Ocorrências (base local de avisos):");
    for (const v of r.vulnerabilidades) {
      linhas.push(
        `  [${ROTULO_SEVERIDADE[v.severidade]}] ${v.id} ${v.pacote}@${v.versao} — ${v.titulo}${v.corrigidaEm ? ` (corrigida em ${v.corrigidaEm})` : ""}`,
      );
    }
    linhas.push("");
  }
  const s = r.resumo;
  linhas.push(
    `Resumo: ${s.declaradas} declaradas · ${s.instaladas} instalações no lock (${s.pacotesUnicos} pacotes únicos)`,
  );
  linhas.push(
    `Atualizações no snapshot local: ${s.desatualizadas} desatualizadas (${s.major} major, ${s.minor} minor, ${s.patch} patch) · ${s.emDia} em dia`,
  );
  linhas.push(
    `Vulnerabilidades: ${s.vulnerabilidades} (${s.vulnPorSeveridade.critica} crítica, ${s.vulnPorSeveridade.alta} alta, ${s.vulnPorSeveridade.media} média, ${s.vulnPorSeveridade.baixa} baixa)`,
  );
  linhas.push(
    `Licenças fora da allowlist: ${s.licencasForaDaLista} · desconhecidas: ${s.licencasDesconhecidas} · versões duplicadas: ${s.duplicadas} · ranges não fixadas: ${s.rangesNaoFixadas}`,
  );
  linhas.push(`Score da portaria: ${s.score}/100 (nota ${s.nota}) — ${s.veredito}.`);
  return linhas.join("\n");
}
