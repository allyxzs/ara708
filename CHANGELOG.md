# Changelog — ARA 708 Guardião de Dependências

## 1.0.0 — 2026-12-15

- Lançamento inicial: portaria local de dependências Node, em TypeScript
  (Node 22+, type stripping, zero dependências), só em `127.0.0.1:7080`.
- Núcleo real: parser de `package.json` e `package-lock.json` (v2/v3
  `packages`, com cortesia ao v1), semver completo (parse/compare com
  pré-lançamentos; ranges `^`, `~`, `>=`, curingas, hífen, `||`).
- Auditoria offline: atualizações major/minor/patch contra snapshot local
  do registro fornecido pelo usuário; vulnerabilidades contra base local
  de avisos (ranges afetados); licenças fora da allowlist (expressões SPDX
  simples com `OR`/`AND`); versões duplicadas no lock; ranges não fixadas;
  fontes externas; lock ausente; instalada fora do range. Score 0–100
  determinístico com fórmula documentada.
- CLI: `demo` (determinística, offline), `auditar` (com `--registro`,
  `--avisos`, `--licencas`, `--sem-lock`, `--json`, `--falhar-em`),
  `conferir` (semver), `grafico`, `serve`, `--version`/`--help`.
- Interface web-objeto: guarita de condomínio com toldo listrado, cancela,
  quadro de chaves (filtros), livro de visitas com crachás carimbados,
  livro de ocorrências e ficha de entrada que audita via API local.
- API JSON: `GET /api/health`, `GET /api/demo`, `POST /api/auditar`.
- `exemplo/` com projeto fictício completo (package.json, lock, snapshot
  e avisos locais de exemplo) usado pela demo e pelos testes.
