// semver.test.ts — parse, precedência e ranges no estilo npm.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseVersao,
  compararVersoes,
  classificarAtualizacao,
  satisfaz,
  ehRangeNaoFixada,
  ehFonteExterna,
} from "../src/semver.ts";

test("parse aceita v, pré-lançamento e build; rejeita lixo", () => {
  assert.deepEqual(parseVersao("v1.2.3-rc.1+build.5")?.pre, ["rc", "1"]);
  assert.equal(parseVersao("1.2.3")?.major, 1);
  assert.equal(parseVersao("1.2"), null);
  assert.equal(parseVersao("latest"), null);
  assert.equal(parseVersao(""), null);
});

test("precedência semver, incluindo pré-lançamentos", () => {
  const ordem = [
    "1.0.0-alpha",
    "1.0.0-alpha.1",
    "1.0.0-alpha.beta",
    "1.0.0-beta",
    "1.0.0-beta.2",
    "1.0.0-beta.11",
    "1.0.0-rc.1",
    "1.0.0",
    "1.0.1",
    "1.1.0",
    "2.0.0",
  ];
  for (let i = 0; i + 1 < ordem.length; i++) {
    assert.equal(
      compararVersoes(parseVersao(ordem[i])!, parseVersao(ordem[i + 1])!),
      -1,
      `${ordem[i]} < ${ordem[i + 1]}`,
    );
  }
  assert.equal(
    compararVersoes(parseVersao("1.0.0+build1")!, parseVersao("1.0.0+build2")!),
    0,
  );
});

test("classificação de atualização major/minor/patch/nenhuma", () => {
  const c = (a: string, b: string) =>
    classificarAtualizacao(parseVersao(a)!, parseVersao(b)!);
  assert.equal(c("8.5.1", "9.0.2"), "major");
  assert.equal(c("4.18.2", "4.21.2"), "minor");
  assert.equal(c("4.17.20", "4.17.21"), "patch");
  assert.equal(c("5.3.0", "5.3.0"), "nenhuma");
  assert.equal(c("5.3.0", "5.2.9"), "nenhuma");
});

test("ranges ^ e ~, incluindo 0.x", () => {
  assert.ok(satisfaz("4.21.2", "^4.18.2"));
  assert.ok(!satisfaz("5.0.0", "^4.18.2"));
  assert.ok(!satisfaz("4.18.1", "^4.18.2"));
  assert.ok(satisfaz("0.27.9", "^0.27.2"));
  assert.ok(!satisfaz("0.28.0", "^0.27.2"));
  assert.ok(satisfaz("0.0.3", "^0.0.3"));
  assert.ok(!satisfaz("0.0.4", "^0.0.3"));
  assert.ok(satisfaz("1.6.9", "~1.6.0"));
  assert.ok(!satisfaz("1.7.0", "~1.6.0"));
  assert.ok(satisfaz("1.9.0", "~1"));
  assert.ok(!satisfaz("2.0.0", "~1"));
  assert.ok(satisfaz("1.2.9", "^1.2"));
});

test("comparadores, curingas, hífen e união", () => {
  assert.ok(satisfaz("4.17.20", "<4.17.21"));
  assert.ok(!satisfaz("4.17.21", "<4.17.21"));
  assert.ok(satisfaz("0.27.2", ">=0.8.1 <0.28.0"));
  assert.ok(!satisfaz("0.28.0", ">=0.8.1 <0.28.0"));
  assert.ok(satisfaz("7.5.4", ">=7.0.0 <7.5.2") === false);
  assert.ok(satisfaz("1.2.3", "1.2.x"));
  assert.ok(!satisfaz("1.3.0", "1.2.x"));
  assert.ok(satisfaz("9.9.9", "*"));
  assert.ok(satisfaz("1.5.0", "1.2.3 - 2.3.4"));
  assert.ok(!satisfaz("2.3.5", "1.2.3 - 2.3.4"));
  assert.ok(satisfaz("3.0.0", "^1.0.0 || ^3.0.0"));
  assert.ok(!satisfaz("2.0.0", "^1.0.0 || ^3.0.0"));
  assert.ok(satisfaz("1.2.3", "=1.2.3"));
  assert.ok(satisfaz("2.0.0", ">1"));
  assert.ok(satisfaz("1.2.0", "<=1.2"));
  assert.ok(!satisfaz("1.2.3", "latest"));
  assert.ok(!satisfaz("lixo", "^1.0.0"));
});

test("range não fixada e fonte externa", () => {
  assert.ok(ehRangeNaoFixada("*"));
  assert.ok(ehRangeNaoFixada("latest"));
  assert.ok(ehRangeNaoFixada(">=1.0.0"));
  assert.ok(!ehRangeNaoFixada("^1.0.0"));
  assert.ok(!ehRangeNaoFixada(">=1.0.0 <2.0.0"));
  assert.ok(ehFonteExterna("git+https://exemplo.invalid/repo.git"));
  assert.ok(ehFonteExterna("file:../local"));
  assert.ok(!ehFonteExterna("^1.0.0"));
});
