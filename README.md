<p align="center">
  <img src="assets/demo.gif" alt="ARA 708 — a portaria das dependências: guarita, livro de visitas com crachás carimbados e cancela" width="820">
</p>

<p align="center">
  <img src="assets/logo.svg" alt="Logo do ARA 708: crachá da portaria com carimbo VENCIDO" width="96">
</p>

<h1 align="center">ARA 708 · Guardião de Dependências</h1>

<p align="center"><em>Crachá vencido não entra.</em></p>

<p align="center">
  A portaria local das dependências do seu projeto Node: confere quem foi
  convidado (<code>package.json</code>), quem realmente entrou
  (<code>package-lock.json</code>) e carimba cada crachá — vencido,
  renovar, ocorrência — <strong>sem sair da sua máquina</strong>.
</p>

---

## O que faz

O Guardião audita um projeto Node a partir de arquivos locais:

- **Atualizações** — classifica cada dependência declarada em salto
  **major / minor / patch / em dia**, comparando a versão do lock com um
  **snapshot local do registro** que você fornece (`registro.json`).
  Ele nunca acessa a rede: o snapshot é um arquivo seu, exportado da sua
  ferramenta de registro, e toda saída o rotula como snapshot local.
- **Vulnerabilidades** — confere **todas** as instalações do lock
  (incluindo transitivas) contra uma **base local de avisos**
  (`avisos.json`), com ranges afetados em semver de verdade
  (`<4.17.21`, `>=0.8.1 <0.28.0`…).
- **Licenças** — aponta licenças fora da allowlist (padrão: MIT, ISC,
  Apache-2.0, BSD-2/3-Clause, 0BSD, Unlicense, CC0-1.0, BlueOak-1.0.0;
  expressões SPDX simples com `OR`/`AND` são entendidas) e pacotes sem
  licença declarada.
- **Bagunça de portaria** — versões duplicadas no lock (o mesmo visitante
  com dois crachás), ranges não fixadas (`*`, `latest`, só piso sem teto),
  dependências de fonte externa (git/URL/`file:`), dependência declarada
  que não aparece no lock, versão instalada fora do range declarado e
  **lock ausente**.
- **Score determinístico 0–100** com nota A–E (fórmula abaixo).
- **Semver completo** próprio: parse/compare com precedência de
  pré-lançamentos e ranges no estilo npm (`^`, `~`, `>=`, curingas
  `1.2.x`, intervalo com hífen, união com `||`, comparadores parciais).
- Parser de `package-lock.json` **v2/v3** (campo `packages`, incluindo
  escopos `@types/node` e aninhamentos), com cortesia ao formato v1.

TypeScript no Node 22+ (type stripping nativo), **zero dependências**,
sem build. Servidor só em `127.0.0.1:7080`.

## Demonstração

```sh
./bin/ara708 demo
```

Audita o projeto fictício de [`exemplo/`](exemplo/) (`portaria-digital`,
descuidadas de propósito) contra o snapshot e os avisos locais de
exemplo. Saída real, determinística e offline:

```
Projeto: portaria-digital@2.4.1
Fontes locais: lock sim · snapshot do registro sim · base de avisos sim (offline, nada de rede)

Livro de visitas (dependências declaradas):
  axios              0.27.2     → 1.7.9      [OCORRÊNCIA] range ^0.27.2 · 1 vuln
  boleto-utils       3.0.1      → 3.0.1      [EM DIA] range ^3.0.0
  chalk              5.3.0      → 5.3.0      [EM DIA] range ^5.3.0
  debug              4.3.4      → 4.3.7      [CARIMBO] range ^4.3.4
  express            4.18.2     → 4.21.2     [RENOVAR] range ^4.18.2
  jsonwebtoken       8.5.1      → 9.0.2      [OCORRÊNCIA] range ^8.5.1 · 1 vuln
  lodash             4.17.20    → 4.17.21    [OCORRÊNCIA] range ^4.17.20 · 1 vuln
  ms                 2.1.3      → 2.1.3      [EM DIA] range *
  relatorios-pdf     1.2.0      → 1.4.0      [RENOVAR] range ^1.2.0
  @types/node        20.11.0    → 22.10.2    [CRACHÁ VENCIDO] range ^20.11.0
  eslint             8.57.0     → 9.17.0     [CRACHÁ VENCIDO] range ^8.57.0
  typescript         5.4.5      → 5.7.2      [RENOVAR] range ^5.4.0
  vitest             1.6.0      → 2.1.8      [CRACHÁ VENCIDO] range ~1.6.0

Ocorrências (base local de avisos):
  [CRÍTICA] AVISO-EXEMPLO-001 jsonwebtoken@8.5.1 — verificação de assinatura pode aceitar token forjado (corrigida em 9.0.0)
  [ALTA] AVISO-EXEMPLO-002 lodash@4.17.20 — injeção de comando via template (corrigida em 4.17.21)
  [MÉDIA] AVISO-EXEMPLO-003 axios@0.27.2 — SSRF por redirecionamento sem revalidação (corrigida em 0.28.0)
  [BAIXA] AVISO-EXEMPLO-004 follow-redirects@1.15.4 — vazamento de cabeçalho de autenticação em redirect (corrigida em 1.15.6)

Resumo: 13 declaradas · 18 instalações no lock (17 pacotes únicos)
Atualizações no snapshot local: 10 desatualizadas (5 major, 3 minor, 2 patch) · 3 em dia
Vulnerabilidades: 4 (1 crítica, 1 alta, 1 média, 1 baixa)
Licenças fora da allowlist: 1 · desconhecidas: 1 · versões duplicadas: 1 · ranges não fixadas: 1
Score da portaria: 41/100 (nota D) — portaria em alerta máximo: crachás vencidos e ocorrências abertas.
```

Repare nos detalhes que a portaria pegou: a vulnerabilidade do
`follow-redirects` é **transitiva** (não está no `package.json`); o
`semver` aparece em duas versões no lock (6.3.1 e 7.5.4); o
`relatorios-pdf` é GPL-3.0-only (fora da allowlist); o `boleto-utils`
entrou sem licença declarada; e o `ms` está com range `*` — crachá em
branco, entra o que aparecer.

<p align="center">
  <img src="assets/print.png" alt="A portaria do ARA 708: guarita com toldo listrado, livro de visitas com carimbos e score 41/100" width="820">
</p>

<p align="center">
  <img src="assets/grafico.svg" alt="Gráfico gerado pelo próprio ARA 708 com os números da demo" width="820">
</p>

`assets/grafico.svg` é gerado pelo próprio código (`./bin/ara708 grafico`),
determinístico byte a byte a partir dos números da demo.

## Como rodar (CLI)

Requer Node 22.18+ (type stripping). Sem instalar nada:

```sh
./bin/ara708 demo                                   # demonstração
./bin/ara708 demo --json                            # a mesma demo em JSON
./bin/ara708 auditar package.json                   # procura package-lock.json ao lado
./bin/ara708 auditar package.json package-lock.json \
    --registro registro.json --avisos avisos.json   # snapshot + avisos locais
./bin/ara708 auditar package.json --sem-lock        # registra a ausência do lock
./bin/ara708 auditar package.json --licencas MIT,ISC,Apache-2.0
./bin/ara708 auditar package.json --avisos avisos.json --falhar-em alta
                                                    # sai com código 2 se houver vuln >= alta
./bin/ara708 conferir 4.17.20 "<4.17.21"            # semver: satisfaz o range?
./bin/ara708 grafico                                # imprime o SVG da demo
./bin/ara708 grafico arq.svg                        # grava o SVG
./bin/ara708 serve                                  # portaria web em 127.0.0.1:7080
./bin/ara708 --help
```

### Formato dos arquivos locais

Snapshot do registro (`--registro`) — você exporta e mantém; o Guardião
só confere contra ele:

```json
{
  "pacotes": {
    "express": { "maisRecente": "4.21.2", "licenca": "MIT" },
    "lodash":  { "maisRecente": "4.17.21", "licenca": "MIT" }
  }
}
```

(também aceita `{ "express": "4.21.2" }` e chaves `latest`/`license`.)

Base local de avisos (`--avisos`):

```json
{
  "avisos": [
    {
      "id": "AVISO-EXEMPLO-002",
      "pacote": "lodash",
      "titulo": "injeção de comando via template",
      "severidade": "alta",
      "afetadas": "<4.17.21",
      "corrigidaEm": "4.17.21"
    }
  ]
}
```

Os arquivos de [`exemplo/`](exemplo/) são fictícios e servem de modelo —
alimente os seus com a base da sua equipe/ferramenta.

### Score

Começa em 100 e desconta, de forma determinística:

| ocorrência | desconto |
|---|---|
| vulnerabilidade crítica / alta / média / baixa | −15 / −9 / −5 / −2 (teto −45) |
| atualização major / minor / patch pendente | −3 / −1 / −1 (tetos −12 / −6 / −3) |
| licença fora da allowlist / desconhecida | −5 / −2 (tetos −15 / −6) |
| versão duplicada no lock | −2 (teto −6) |
| range não fixada | −2 (teto −6) |
| lock ausente | −12 |
| declarada ausente no lock | −4 (teto −12) |
| instalada fora do range declarado | −6 (teto −12) |

Nota: A ≥ 90, B ≥ 75, C ≥ 60, D ≥ 40, E abaixo disso.

## Interface web

```sh
./bin/ara708 serve            # http://127.0.0.1:7080/
./bin/ara708 serve --porta 7080
```

A página é a **portaria do condomínio**: guarita com toldo listrado,
janela gradeada e o porteiro, placa com o score carimbado, cancela que
sobe e desce, quadro de chaves que filtra o livro, e o **livro de
visitas** aberto — uma linha pautada por dependência, com o crachá
colorido e o carimbo da situação (CRACHÁ VENCIDO, RENOVAR, CARIMBO,
EM DIA, OCORRÊNCIA). Clicar numa linha abre a ficha do visitante; o
livro de ocorrências lista as vulnerabilidades e demais achados; e a
**ficha de entrada** no balcão audita um `package.json` (e lock) colado
na hora, via API local. HTML/CSS/JS inline, sem CDN nem fonte externa.

## API JSON

| rota | descrição |
|---|---|
| `GET /` | a portaria (UI) |
| `GET /api/health` | `{ "ok": true, "agente": "ara708", "versao": "1.0.0" }` |
| `GET /api/demo` | relatório completo da demo (exemplo/, offline) |
| `POST /api/auditar` | audita e devolve o relatório |

`POST /api/auditar` aceita objeto ou texto JSON em cada campo:

```sh
curl -s http://127.0.0.1:7080/api/auditar \
  -H 'content-type: application/json' \
  -d '{"packageJson": {"name":"meu-projeto","version":"1.0.0",
        "dependencies":{"lodash":"^4.17.20"}},
       "usarExemplo": true}'
```

Campos: `packageJson` (obrigatório), `lock`, `registro`, `avisos`,
`licencas` (array) e `usarExemplo` (usa o snapshot + avisos de exemplo
quando os seus não forem informados — sempre rotulados como locais).

## Testes

```sh
node --test tests/*.test.ts     # ou: make test
make check                      # testes + grafico byte a byte + demo
```

25 testes cobrindo semver (precedência, ranges), o núcleo da auditoria
(números exatos da demo, lock ausente, licenças SPDX, duplicadas), a CLI
(demo, `auditar`, `--falhar-em`, `conferir`, gráfico byte a byte) e o
servidor (health, demo, `POST /api/auditar`, UI sem CDN).

## Privacidade

Tudo local e privado: o Guardião lê apenas os arquivos que você apontar,
não acessa a rede, não manda código nem nomes de pacotes para nuvem
nenhuma, e o servidor escuta só em `127.0.0.1`. Snapshot do registro e
base de avisos são arquivos seus — a ferramenta confere contra eles e os
rotula como locais em toda saída. Sem IA, sem telemetria, sem
dependências.

## Estrutura

```
bin/ara708            lançador executável
src/semver.ts         semver: parse/compare/ranges
src/guardiao.ts       núcleo da auditoria + relatório em texto
src/demo.ts           demo determinística sobre exemplo/
src/grafico.ts        assets/grafico.svg gerado pelo código
src/pagina.ts         a portaria (UI-objeto, inline)
src/servidor.ts       HTTP local 127.0.0.1:7080 + API JSON
src/main.ts           CLI
exemplo/              package.json, package-lock.json, registro.json, avisos.json
tests/                semver, núcleo, CLI, servidor
tools/make_assets.py  gera print.png e demo.gif com PIL
assets/               logo.svg, print.png, demo.gif, grafico.svg
```

## Licença

MIT — Copyright (c) 2026 allyxzs. Veja [LICENSE](LICENSE).
