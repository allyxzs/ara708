// main.ts — CLI do ARA 708 Guardião de Dependências.
//
//   bin/ara708 demo [--json]                 demonstração determinística
//   bin/ara708 auditar <package.json> [package-lock.json]
//              [--registro f] [--avisos f] [--licencas MIT,ISC]
//              [--sem-lock] [--json] [--falhar-em critica|alta|media|baixa]
//   bin/ara708 conferir <versao> <range>     semver: a versão satisfaz?
//   bin/ara708 grafico [arquivo]             SVG determinístico da demo
//   bin/ara708 serve [--porta 7080]          portaria web local
//   bin/ara708 --version | --help
//
// Atualizações e vulnerabilidades são conferidas contra arquivos LOCAIS
// que você fornece (snapshot do registro + base de avisos). Sem rede.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { auditar, formatarRelatorio } from "./guardiao.ts";
import type { Severidade } from "./guardiao.ts";
import { satisfaz, parseVersao } from "./semver.ts";
import { relatorioDemo, executarDemo } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO, VERSAO } from "./servidor.ts";

const AJUDA = `ARA 708 · Guardião de Dependências ${VERSAO}
Crachá vencido não entra.

Audita as dependências de um projeto Node sem sair da máquina
(TypeScript no Node 22+, zero dependências): lê package.json +
package-lock.json (v2/v3), classifica atualizações major/minor/patch
contra um snapshot LOCAL do registro que você fornece, confere
vulnerabilidades contra uma base LOCAL de avisos, e aponta licenças
fora da allowlist, versões duplicadas, ranges não fixadas e lock
ausente. Nada acessa a rede.

Uso:
  ./bin/ara708 demo                  demonstração com o projeto de exemplo/
  ./bin/ara708 demo --json           a mesma demo em JSON
  ./bin/ara708 auditar package.json
                                     audita; procura package-lock.json ao lado
  ./bin/ara708 auditar package.json package-lock.json \\
      --registro registro.json --avisos avisos.json
  ./bin/ara708 auditar package.json --sem-lock --json
  ./bin/ara708 auditar package.json --licencas MIT,ISC,Apache-2.0
  ./bin/ara708 auditar package.json --falhar-em alta
                                     sai com código 2 se houver vuln >= alta
  ./bin/ara708 conferir 4.17.20 "<4.17.21"   semver: satisfaz o range?
  ./bin/ara708 grafico               imprime assets/grafico.svg
  ./bin/ara708 grafico arq.svg       grava o gráfico em arq.svg
  ./bin/ara708 serve                 portaria web em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara708 serve --porta 7080
  ./bin/ara708 --help                esta ajuda

Formatos dos arquivos locais: veja exemplo/registro.json e
exemplo/avisos.json. Score 0–100 determinístico, fórmula no README.
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i !== -1 ? args[i + 1] : undefined;
}

function posicionais(args: string[]): string[] {
  const comValor = new Set(["--registro", "--avisos", "--licencas", "--falhar-em", "--porta"]);
  const saida: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (comValor.has(args[i])) i++;
    else if (!args[i].startsWith("--")) saida.push(args[i]);
  }
  return saida;
}

function lerArquivoJson(caminho: string): unknown {
  try {
    return JSON.parse(readFileSync(caminho, "utf8"));
  } catch (erro) {
    throw new Error(
      `não consegui ler ${caminho}: ${erro instanceof Error ? erro.message : erro}`,
    );
  }
}

const ORDEM_SEVERIDADE: Severidade[] = ["critica", "alta", "media", "baixa"];

function comandoAuditar(args: string[]): number {
  const [caminhoPackage, caminhoLockArg] = posicionais(args);
  if (!caminhoPackage) {
    console.error("uso: ./bin/ara708 auditar <package.json> [package-lock.json] [--registro f] [--avisos f]");
    return 1;
  }
  let caminhoLock: string | null = caminhoLockArg ?? null;
  if (!caminhoLock && !args.includes("--sem-lock")) {
    const vizinho = join(dirname(caminhoPackage), "package-lock.json");
    if (existsSync(vizinho)) caminhoLock = vizinho;
  }
  const registro = opcao(args, "--registro");
  const avisos = opcao(args, "--avisos");
  const licencas = opcao(args, "--licencas");
  const relatorio = auditar({
    packageJson: lerArquivoJson(caminhoPackage),
    lock: caminhoLock ? lerArquivoJson(caminhoLock) : null,
    registro: registro ? lerArquivoJson(registro) : null,
    avisos: avisos ? lerArquivoJson(avisos) : null,
    licencasPermitidas: licencas
      ? licencas.split(",").map((l) => l.trim()).filter(Boolean)
      : undefined,
  });
  if (args.includes("--json")) {
    console.log(JSON.stringify(relatorio, null, 2));
  } else {
    console.log("ARA 708 · Guardião de Dependências — conferência na portaria");
    if (caminhoLock) console.log(`Lock conferido: ${caminhoLock}`);
    console.log("");
    console.log(formatarRelatorio(relatorio));
  }
  const falharEm = opcao(args, "--falhar-em");
  if (falharEm) {
    const limite = ORDEM_SEVERIDADE.indexOf(falharEm as Severidade);
    if (limite === -1) {
      console.error(`--falhar-em inválido: ${falharEm} (use critica|alta|media|baixa)`);
      return 1;
    }
    const estourou = relatorio.vulnerabilidades.some(
      (v) => ORDEM_SEVERIDADE.indexOf(v.severidade) <= limite,
    );
    if (estourou) {
      console.error(`portaria barrou: há vulnerabilidade de severidade >= ${falharEm}.`);
      return 2;
    }
  }
  return 0;
}

export function main(argv: string[]): number {
  const [comando, ...resto] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "-v":
      case "version":
        console.log(`ara708 ${VERSAO}`);
        return 0;
      case "demo":
        console.log(
          resto.includes("--json")
            ? JSON.stringify(executarDemo(), null, 2)
            : relatorioDemo(),
        );
        return 0;
      case "auditar":
        return comandoAuditar(resto);
      case "conferir": {
        const [versao, range] = posicionais(resto);
        if (!versao || !range || !parseVersao(versao)) {
          console.error('uso: ./bin/ara708 conferir <versao> <range>   ex.: conferir 4.17.20 "<4.17.21"');
          return 1;
        }
        const ok = satisfaz(versao, range);
        console.log(`${versao} ${ok ? "satisfaz" : "NÃO satisfaz"} o range "${range}".`);
        return ok ? 0 : 1;
      }
      case "grafico": {
        const svg = gerarGrafico();
        const destino = posicionais(resto)[0];
        if (destino) {
          writeFileSync(destino, svg);
          console.log(`gráfico gravado em ${destino}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve": {
        const porta = Number(opcao(resto, "--porta") ?? PORTA_PADRAO);
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          console.error(`porta inválida: ${opcao(resto, "--porta")}`);
          return 1;
        }
        servir(porta);
        return 0;
      }
      default:
        console.error(`comando desconhecido: ${comando}\n`);
        console.error(AJUDA);
        return 1;
    }
  } catch (erro) {
    console.error(`erro: ${erro instanceof Error ? erro.message : erro}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
