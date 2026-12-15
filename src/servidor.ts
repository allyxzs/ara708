// servidor.ts — HTTP local do ARA 708, só em 127.0.0.1:7080.
//
//   GET  /              a portaria (UI-objeto)
//   GET  /api/health    { ok, agente, versao }
//   GET  /api/demo      relatório da demo (exemplo/, offline)
//   POST /api/auditar   { packageJson, lock?, registro?, avisos?,
//                         licencas?, usarExemplo? } → relatório
// Os campos aceitam objeto JSON ou texto JSON (a ficha da UI cola texto).
// Sem snapshot próprio e com usarExemplo, confere contra os arquivos de
// exemplo — sempre rotulados como snapshot/base LOCAL, nunca rede.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { auditar } from "./guardiao.ts";
import { executarDemo, lerJsonExemplo } from "./demo.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 7080;
export const VERSAO = "1.0.0";
const LIMITE_CORPO = 2 * 1024 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
  });
  res.end(corpo);
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const pedacos: Buffer[] = [];
    let total = 0;
    req.on("data", (pedaco: Buffer) => {
      total += pedaco.length;
      if (total > LIMITE_CORPO) {
        reject(new Error("corpo grande demais para a ficha da portaria (máx. 2 MB)."));
        req.destroy();
        return;
      }
      pedacos.push(pedaco);
    });
    req.on("end", () => resolve(Buffer.concat(pedacos).toString("utf8")));
    req.on("error", reject);
  });
}

/** Aceita objeto já parseado ou texto JSON; vazio/null vira null. */
function comoJson(valor: unknown, campo: string): unknown {
  if (valor == null || valor === "") return null;
  if (typeof valor === "string") {
    try {
      return JSON.parse(valor);
    } catch {
      throw new Error(`campo "${campo}" não é JSON válido.`);
    }
  }
  return valor;
}

export function criarServidor(): Server {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/") {
        const html = paginaHtml();
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(html),
        });
        res.end(html);
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/health") {
        responderJson(res, 200, { ok: true, agente: "ara708", versao: VERSAO });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/demo") {
        responderJson(res, 200, executarDemo());
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/auditar") {
        const corpo = JSON.parse((await lerCorpo(req)) || "{}") as Record<string, unknown>;
        const packageJson = comoJson(corpo.packageJson, "packageJson");
        if (!packageJson) {
          responderJson(res, 400, { erro: 'informe "packageJson" (objeto ou texto JSON).' });
          return;
        }
        let registro = comoJson(corpo.registro, "registro");
        let avisos = comoJson(corpo.avisos, "avisos");
        if (corpo.usarExemplo === true) {
          registro ??= lerJsonExemplo("registro.json");
          avisos ??= lerJsonExemplo("avisos.json");
        }
        const licencas = Array.isArray(corpo.licencas)
          ? corpo.licencas.filter((l): l is string => typeof l === "string")
          : undefined;
        const relatorio = auditar({
          packageJson,
          lock: comoJson(corpo.lock, "lock"),
          registro,
          avisos,
          licencasPermitidas: licencas,
        });
        responderJson(res, 200, relatorio);
        return;
      }
      responderJson(res, 404, { erro: `rota não encontrada: ${req.method} ${url.pathname}` });
    } catch (erro) {
      responderJson(res, 400, {
        erro: erro instanceof Error ? erro.message : String(erro),
      });
    }
  });
}

export function servir(porta = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 708 · Guardião de Dependências — portaria aberta em http://127.0.0.1:${porta}/`);
    console.log("Crachá vencido não entra. Ctrl+C fecha a guarita.");
  });
  return servidor;
}
