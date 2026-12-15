// guardiao.test.ts — núcleo da auditoria + números exatos da demo.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditar,
  lerLock,
  nomeDoCaminho,
  licencaPermitida,
  LICENCAS_PADRAO,
} from "../src/guardiao.ts";
import { executarDemo } from "../src/demo.ts";

test("demo: números determinísticos do projeto de exemplo", () => {
  const r = executarDemo();
  assert.equal(r.projeto.nome, "portaria-digital");
  assert.equal(r.resumo.declaradas, 13);
  assert.equal(r.resumo.instaladas, 18);
  assert.equal(r.resumo.pacotesUnicos, 17);
  assert.equal(r.resumo.desatualizadas, 10);
  assert.equal(r.resumo.major, 5);
  assert.equal(r.resumo.minor, 3);
  assert.equal(r.resumo.patch, 2);
  assert.equal(r.resumo.emDia, 3);
  assert.equal(r.resumo.vulnerabilidades, 4);
  assert.deepEqual(r.resumo.vulnPorSeveridade, {
    critica: 1,
    alta: 1,
    media: 1,
    baixa: 1,
  });
  assert.equal(r.resumo.licencasForaDaLista, 1); // relatorios-pdf GPL-3.0-only
  assert.equal(r.resumo.licencasDesconhecidas, 1); // boleto-utils
  assert.equal(r.resumo.duplicadas, 1); // semver 6.3.1 + 7.5.4
  assert.equal(r.resumo.rangesNaoFixadas, 1); // ms "*"
  assert.equal(r.resumo.score, 41);
  assert.equal(r.resumo.nota, "D");
  assert.deepEqual(r.duplicadas, [{ nome: "semver", versoes: ["6.3.1", "7.5.4"] }]);
  // o aviso do semver (>=7.0.0 <7.5.2) não atinge nenhuma versão instalada
  assert.ok(!r.vulnerabilidades.some((v) => v.pacote === "semver"));
  // vulnerabilidade transitiva (follow-redirects) é registrada
  assert.ok(r.vulnerabilidades.some((v) => v.pacote === "follow-redirects"));
});

test("nome do caminho do lock, incluindo escopo e aninhamento", () => {
  assert.equal(nomeDoCaminho("node_modules/express"), "express");
  assert.equal(nomeDoCaminho("node_modules/@types/node"), "@types/node");
  assert.equal(
    nomeDoCaminho("node_modules/eslint/node_modules/semver"),
    "semver",
  );
  assert.equal(nomeDoCaminho(""), null);
});

test("lock v1 (árvore dependencies) também é lido", () => {
  const instalados = lerLock({
    lockfileVersion: 1,
    dependencies: {
      express: {
        version: "4.18.2",
        license: "MIT",
        dependencies: { qs: { version: "6.11.0", license: "BSD-3-Clause" } },
      },
    },
  });
  assert.equal(instalados.length, 2);
  assert.equal(instalados[1].caminho, "node_modules/express/node_modules/qs");
});

test("lock ausente, ausente-no-lock e fora-do-range viram achados", () => {
  const packageJson = {
    name: "x",
    version: "1.0.0",
    dependencies: { express: "^4.18.2", sumiu: "^1.0.0" },
  };
  const semLock = auditar({ packageJson });
  assert.ok(semLock.achados.some((a) => a.tipo === "lock-ausente"));
  assert.equal(semLock.fontes.lock, false);

  const comLock = auditar({
    packageJson,
    lock: {
      lockfileVersion: 3,
      packages: {
        "": { name: "x", version: "1.0.0" },
        "node_modules/express": { version: "5.0.0", license: "MIT" },
      },
    },
  });
  assert.ok(comLock.achados.some((a) => a.tipo === "ausente-no-lock" && a.pacote === "sumiu"));
  assert.ok(comLock.achados.some((a) => a.tipo === "fora-do-range" && a.pacote === "express"));
});

test("licenças: allowlist, expressão SPDX OR/AND e desconhecida", () => {
  assert.equal(licencaPermitida("MIT", LICENCAS_PADRAO), true);
  assert.equal(licencaPermitida("GPL-3.0-only", LICENCAS_PADRAO), false);
  assert.equal(licencaPermitida("(MIT OR GPL-3.0-only)", LICENCAS_PADRAO), true);
  assert.equal(licencaPermitida("MIT AND GPL-3.0-only", LICENCAS_PADRAO), false);
  assert.equal(licencaPermitida(null, LICENCAS_PADRAO), null);
  assert.equal(licencaPermitida("UNLICENSED", LICENCAS_PADRAO), false);
  // allowlist customizada libera o GPL
  assert.equal(licencaPermitida("GPL-3.0-only", ["GPL-3.0-only"]), true);
});

test("projeto limpo tira nota A e score 100", () => {
  const r = auditar({
    packageJson: {
      name: "limpo",
      version: "1.0.0",
      dependencies: { chalk: "^5.3.0" },
    },
    lock: {
      lockfileVersion: 3,
      packages: {
        "": { name: "limpo", version: "1.0.0" },
        "node_modules/chalk": { version: "5.3.0", license: "MIT" },
      },
    },
    registro: { pacotes: { chalk: { maisRecente: "5.3.0", licenca: "MIT" } } },
    avisos: { avisos: [] },
  });
  assert.equal(r.resumo.score, 100);
  assert.equal(r.resumo.nota, "A");
  assert.equal(r.resumo.emDia, 1);
  assert.equal(r.achados.length, 0);
});

test("registro aceita formatos alternativos (latest/license, string)", () => {
  const r = auditar({
    packageJson: { name: "x", version: "1.0.0", dependencies: { a: "^1.0.0", b: "^2.0.0" } },
    lock: {
      lockfileVersion: 3,
      packages: {
        "": {},
        "node_modules/a": { version: "1.0.0", license: "MIT" },
        "node_modules/b": { version: "2.0.0", license: "MIT" },
      },
    },
    registro: { a: "2.0.0", b: { latest: "2.1.0", license: "MIT" } },
  });
  assert.equal(r.resumo.major, 1);
  assert.equal(r.resumo.minor, 1);
});
