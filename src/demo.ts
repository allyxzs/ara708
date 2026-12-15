// demo.ts — demonstração determinística e offline do ARA 708.
// Audita o projeto fictício de exemplo/ contra o snapshot local do
// registro e a base local de avisos que acompanham o repositório.
// Sem datas, sem rede, sem git: os mesmos números em qualquer máquina.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditar, formatarRelatorio } from "./guardiao.ts";
import type { Relatorio } from "./guardiao.ts";

export const PASTA_EXEMPLO = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "exemplo",
);

export function lerJsonExemplo(nome: string): unknown {
  return JSON.parse(readFileSync(join(PASTA_EXEMPLO, nome), "utf8"));
}

export function executarDemo(): Relatorio {
  return auditar({
    packageJson: lerJsonExemplo("package.json"),
    lock: lerJsonExemplo("package-lock.json"),
    registro: lerJsonExemplo("registro.json"),
    avisos: lerJsonExemplo("avisos.json"),
  });
}

export function relatorioDemo(): string {
  const r = executarDemo();
  return [
    "ARA 708 · Guardião de Dependências — demonstração",
    "Crachá vencido não entra. (projeto fictício de exemplo/, snapshot e",
    "avisos locais de exemplo — offline, nada sai desta máquina)",
    "",
    formatarRelatorio(r),
  ].join("\n");
}
