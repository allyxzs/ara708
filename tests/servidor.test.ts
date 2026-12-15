// servidor.test.ts — API JSON em 127.0.0.1, porta efêmera:
// health, demo, auditar (POST) e a página da portaria.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET /api/health", async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  const dados = (await r.json()) as Record<string, unknown>;
  assert.equal(dados.ok, true);
  assert.equal(dados.agente, "ara708");
});

test("GET / serve a portaria (livro de visitas, sem CDN)", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /Livro de visitas/);
  assert.match(html, /PORTARIA/);
  assert.match(html, /Crachá vencido não entra/);
  assert.doesNotMatch(html, /https?:\/\/cdn|fonts\.googleapis/);
});

test("GET /api/demo traz os números do exemplo", async () => {
  const r = await fetch(`${base}/api/demo`);
  assert.equal(r.status, 200);
  const dados = (await r.json()) as any;
  assert.equal(dados.resumo.declaradas, 13);
  assert.equal(dados.resumo.major, 5);
  assert.equal(dados.resumo.vulnerabilidades, 4);
  assert.equal(dados.resumo.score, 41);
});

test("POST /api/auditar com texto JSON e snapshot de exemplo", async () => {
  const r = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      packageJson: JSON.stringify({
        name: "meu-projeto",
        version: "1.0.0",
        dependencies: { lodash: "^4.17.20" },
      }),
      lock: JSON.stringify({
        lockfileVersion: 3,
        packages: {
          "": { name: "meu-projeto", version: "1.0.0" },
          "node_modules/lodash": { version: "4.17.20", license: "MIT" },
        },
      }),
      usarExemplo: true,
    }),
  });
  assert.equal(r.status, 200);
  const dados = (await r.json()) as any;
  assert.equal(dados.resumo.vulnerabilidades, 1);
  assert.equal(dados.dependencias[0].atualizacao, "patch");
  assert.equal(dados.dependencias[0].situacao, "vulneravel");
});

test("POST /api/auditar sem packageJson é 400; rota desconhecida é 404", async () => {
  const r = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(r.status, 400);
  const r404 = await fetch(`${base}/nao-existe`);
  assert.equal(r404.status, 404);
});
