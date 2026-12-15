// cli.test.ts — bin/ara708 de verdade: demo, auditar, conferir, grafico.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara708");

function rodar(...args: string[]) {
  return spawnSync(BIN, args, { cwd: RAIZ, encoding: "utf8" });
}

test("--version e --help", () => {
  const v = rodar("--version");
  assert.equal(v.status, 0);
  assert.match(v.stdout, /ara708 1\.0\.0/);
  const h = rodar("--help");
  assert.equal(h.status, 0);
  assert.match(h.stdout, /auditar/);
  assert.match(h.stdout, /7080/);
});

test("demo determinística com os números do exemplo", () => {
  const a = rodar("demo");
  const b = rodar("demo");
  assert.equal(a.status, 0);
  assert.equal(a.stdout, b.stdout);
  assert.match(a.stdout, /13 declaradas/);
  assert.match(a.stdout, /5 major, 3 minor, 2 patch/);
  assert.match(a.stdout, /Score da portaria: 41\/100 \(nota D\)/);
  const json = JSON.parse(rodar("demo", "--json").stdout);
  assert.equal(json.resumo.score, 41);
  assert.equal(json.resumo.vulnerabilidades, 4);
});

test("auditar o exemplo com registro e avisos locais", () => {
  const r = rodar(
    "auditar",
    "exemplo/package.json",
    "exemplo/package-lock.json",
    "--registro",
    "exemplo/registro.json",
    "--avisos",
    "exemplo/avisos.json",
  );
  assert.equal(r.status, 0);
  assert.match(r.stdout, /portaria-digital@2\.4\.1/);
  assert.match(r.stdout, /CRACHÁ VENCIDO/);
});

test("auditar --falhar-em barra na portaria com código 2", () => {
  const barra = rodar(
    "auditar",
    "exemplo/package.json",
    "--avisos",
    "exemplo/avisos.json",
    "--falhar-em",
    "alta",
  );
  assert.equal(barra.status, 2);
  const semAvisos = rodar("auditar", "exemplo/package.json", "--falhar-em", "critica");
  assert.equal(semAvisos.status, 0);
});

test("auditar sem lock registra a ausência", () => {
  const r = rodar("auditar", "exemplo/package.json", "--sem-lock", "--json");
  assert.equal(r.status, 0);
  const json = JSON.parse(r.stdout);
  assert.equal(json.fontes.lock, false);
  assert.ok(json.achados.some((a: { tipo: string }) => a.tipo === "lock-ausente"));
});

test("conferir semver pela CLI", () => {
  assert.equal(rodar("conferir", "4.17.20", "<4.17.21").status, 0);
  assert.equal(rodar("conferir", "4.17.21", "<4.17.21").status, 1);
  assert.match(rodar("conferir", "4.21.2", "^4.18.2").stdout, /satisfaz/);
});

test("grafico confere byte a byte com assets/grafico.svg", () => {
  const r = rodar("grafico");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, readFileSync(join(RAIZ, "assets", "grafico.svg"), "utf8"));
});
