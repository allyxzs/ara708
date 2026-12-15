// pagina.ts — a portaria do ARA 708 (HTML/CSS/JS inline, sem CDN).
//
// O objeto: guarita de condomínio à esquerda (toldo listrado, janela
// gradeada, cancela, placa com o score) e o livro de visitas aberto à
// direita, com uma linha pautada por dependência e o crachá de cada uma
// carimbado (VENCIDO, RENOVAR, CARIMBO, EM DIA, OCORRÊNCIA). O quadro
// de chaves filtra o livro; clicar numa linha abre a ficha do visitante;
// a ficha de entrada no balcão audita um package.json colado, via API
// local. Tudo com os dados reais da demo (GET /api/demo).

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 708 · Guardião de Dependências — Portaria</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 18px 14px 40px; color: #26291f;
    font-family: Georgia, "Times New Roman", serif;
    background:
      repeating-linear-gradient(0deg, rgba(0,0,0,.05) 0 2px, transparent 2px 46px),
      repeating-linear-gradient(90deg, rgba(0,0,0,.05) 0 2px, transparent 2px 92px),
      linear-gradient(180deg, #6b7560, #525c47 70%, #454f3c);
    min-height: 100vh;
  }
  .calcada { max-width: 1180px; margin: 0 auto; }
  .placa-rua {
    display: inline-block; background: #1f4d2e; color: #f2f5e9;
    border: 3px solid #e8ecd9; border-radius: 6px; padding: 6px 18px;
    font-family: ui-monospace, Menlo, Consolas, monospace; letter-spacing: .14em;
    font-size: 15px; box-shadow: 0 4px 10px rgba(0,0,0,.35);
  }
  .cena { display: grid; grid-template-columns: 300px 1fr; gap: 22px; margin-top: 16px; align-items: start; }
  @media (max-width: 860px) { .cena { grid-template-columns: 1fr; } }

  /* --- guarita --- */
  .guarita {
    background: linear-gradient(180deg, #e9e2cc, #d9cfb0);
    border: 3px solid #3c4636; border-radius: 8px 8px 4px 4px;
    box-shadow: 0 10px 24px rgba(0,0,0,.4); overflow: hidden;
  }
  .toldo {
    height: 44px;
    background: repeating-linear-gradient(90deg, #2e7d4f 0 34px, #f0ead2 34px 68px);
    border-bottom: 5px solid #1f4d2e;
    clip-path: polygon(0 0, 100% 0, 97% 100%, 3% 100%);
  }
  .janela {
    margin: 16px 18px 0; height: 148px; border: 4px solid #3c4636; border-radius: 4px;
    background:
      repeating-linear-gradient(90deg, transparent 0 26px, rgba(40,48,38,.85) 26px 30px),
      linear-gradient(160deg, #b9cdb4, #7e9678 55%, #5d7460);
    position: relative;
  }
  .janela .porteiro {
    position: absolute; left: 50%; bottom: 0; transform: translateX(-50%);
    width: 74px; height: 96px;
  }
  .janela .luz {
    position: absolute; top: 8px; right: 10px; width: 14px; height: 14px; border-radius: 50%;
    background: #d33; box-shadow: 0 0 12px #d33; animation: pisca 1.6s infinite;
  }
  @keyframes pisca { 0%,100% { opacity: 1; } 50% { opacity: .25; } }
  .placa-portaria {
    margin: 14px 18px 0; text-align: center; background: #24402c; color: #f0ead2;
    border: 2px solid #c9b96a; border-radius: 4px; padding: 8px 6px;
  }
  .placa-portaria .numero { font-size: 30px; font-weight: bold; letter-spacing: .22em; }
  .placa-portaria .nome { font-family: ui-monospace, monospace; font-size: 12px; letter-spacing: .18em; }
  .slogan { text-align: center; font-style: italic; margin: 10px 14px 0; color: #4a4433; }
  .medidor { margin: 14px 18px 4px; text-align: center; }
  .medidor .score { font-family: ui-monospace, monospace; font-size: 52px; font-weight: bold; line-height: 1; }
  .medidor .nota {
    display: inline-block; border: 3px solid #b3261e; color: #b3261e; border-radius: 6px;
    padding: 0 10px; font-family: ui-monospace, monospace; font-weight: bold; font-size: 20px;
    transform: rotate(-6deg); margin-left: 8px; vertical-align: 10px;
  }
  .medidor .veredito { font-size: 14px; color: #4a4433; margin-top: 6px; }
  .cancela { margin: 16px 0 18px; position: relative; height: 54px; }
  .cancela .poste {
    position: absolute; left: 26px; bottom: 0; width: 34px; height: 52px;
    background: #3c4636; border-radius: 4px 4px 0 0;
  }
  .cancela .braco {
    position: absolute; left: 44px; bottom: 42px; width: 218px; height: 13px; border-radius: 6px;
    background: repeating-linear-gradient(90deg, #b3261e 0 26px, #f4ecd8 26px 52px);
    border: 2px solid #6e1a15; transform-origin: 6px 50%; transform: rotate(-14deg);
    transition: transform .8s ease;
  }
  .cancela.aberta .braco { transform: rotate(-52deg); }
  .cancela button {
    position: absolute; right: 16px; bottom: 0; font-family: ui-monospace, monospace;
    background: #24402c; color: #f0ead2; border: 2px solid #c9b96a; border-radius: 4px;
    padding: 6px 10px; cursor: pointer; font-size: 12px;
  }
  .quadro-chaves {
    margin: 0 18px 18px; background: #6b543a; border: 3px solid #4c3a26; border-radius: 6px;
    padding: 10px 12px 12px; color: #f0ead2;
  }
  .quadro-chaves h3 { margin: 0 0 8px; font-size: 13px; letter-spacing: .16em; font-family: ui-monospace, monospace; font-weight: normal; }
  .chave {
    display: inline-block; margin: 3px 4px 3px 0; cursor: pointer;
    background: #e9e2cc; color: #33301f; border: 1px solid #b3a67e; border-radius: 3px;
    padding: 3px 9px 3px 16px; font-family: ui-monospace, monospace; font-size: 12px; position: relative;
  }
  .chave::before {
    content: ""; position: absolute; left: 5px; top: 50%; width: 6px; height: 6px;
    border: 2px solid #8a7a55; border-radius: 50%; transform: translateY(-50%);
  }
  .chave.ativa { background: #c9b96a; font-weight: bold; }

  /* --- livro de visitas --- */
  .livro {
    background: #f4ecd8; border: 3px solid #5d4a2f; border-radius: 6px 14px 14px 6px;
    box-shadow: 0 12px 28px rgba(0,0,0,.45), inset 18px 0 24px -18px rgba(93,74,47,.8);
    padding: 20px 26px 22px 38px; position: relative;
  }
  .livro::before {
    content: ""; position: absolute; left: 16px; top: 0; bottom: 0; width: 2px;
    background: repeating-linear-gradient(180deg, #b3261e 0 10px, transparent 10px 22px); opacity: .45;
  }
  .livro h1 { margin: 0; font-size: 27px; color: #2e3b2a; }
  .livro .sub { font-family: ui-monospace, monospace; font-size: 13px; color: #5a5340; margin: 4px 0 6px; }
  .resumo-linha { font-family: ui-monospace, monospace; font-size: 13px; color: #33301f; border-top: 1px solid #c9b96a; border-bottom: 1px solid #c9b96a; padding: 7px 0; }
  .linha-visita {
    display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center;
    padding: 7px 4px; cursor: pointer; border-bottom: 1px solid #c9d4e4;
    background-image: linear-gradient(transparent 96%, rgba(120,140,180,.25));
  }
  .linha-visita:hover { background-color: rgba(201,185,106,.18); }
  .linha-visita .quem { font-family: ui-monospace, monospace; font-size: 15px; }
  .linha-visita .quem b { font-size: 16px; }
  .linha-visita .detalhe-linha { font-family: ui-monospace, monospace; font-size: 12px; color: #5a5340; }
  .cracha {
    display: inline-block; vertical-align: -3px; margin-right: 8px; width: 34px; height: 44px;
    border-radius: 5px; position: relative; border: 2px solid rgba(0,0,0,.35);
  }
  .cracha::before { content: ""; position: absolute; top: 4px; left: 50%; transform: translateX(-50%); width: 12px; height: 5px; border-radius: 3px; background: #f4ecd8; }
  .cracha::after { content: ""; position: absolute; top: 15px; left: 50%; transform: translateX(-50%); width: 15px; height: 15px; border-radius: 50%; background: rgba(255,255,255,.75); }
  .cracha.major, .cracha.vulneravel { background: #b3261e; }
  .cracha.minor { background: #c98a00; }
  .cracha.patch { background: #2f5d8a; }
  .cracha.em-dia { background: #2e7d4f; }
  .cracha.sem-registro { background: #8a8578; }
  .carimbo {
    font-family: ui-monospace, monospace; font-weight: bold; font-size: 13px; letter-spacing: .08em;
    border: 3px double currentColor; border-radius: 5px; padding: 2px 9px; transform: rotate(-4deg);
    white-space: nowrap;
  }
  .carimbo.major, .carimbo.vulneravel { color: #b3261e; }
  .carimbo.minor { color: #9a6a00; }
  .carimbo.patch { color: #2f5d8a; }
  .carimbo.em-dia { color: #2e7d4f; }
  .carimbo.sem-registro { color: #6e6a5c; }
  .ficha {
    margin-top: 14px; background: #fdf8ea; border: 1px dashed #8a7a55; border-radius: 4px;
    padding: 12px 16px; font-family: ui-monospace, monospace; font-size: 13.5px; display: none;
  }
  .ficha.aberta { display: block; }
  .ficha h3 { margin: 0 0 6px; font-family: Georgia, serif; }

  /* --- ocorrências + ficha de entrada --- */
  .balcao { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 22px; }
  @media (max-width: 860px) { .balcao { grid-template-columns: 1fr; } }
  .ocorrencias {
    background: #efe6cf; border: 2px solid #5d4a2f; border-radius: 4px; padding: 16px 20px;
    box-shadow: 0 8px 18px rgba(0,0,0,.35);
  }
  .ocorrencias h2, .ficha-entrada h2 { margin: 0 0 8px; font-size: 20px; color: #2e3b2a; }
  .ocorrencia { font-family: ui-monospace, monospace; font-size: 13px; padding: 6px 0; border-bottom: 1px dotted #b3a67e; }
  .sev { font-weight: bold; }
  .sev.critica { color: #b3261e; } .sev.alta { color: #d35400; }
  .sev.media { color: #9a6a00; } .sev.baixa { color: #6e6a5c; }
  .ficha-entrada {
    background: #f8f3e2; border: 2px solid #5d4a2f; border-radius: 4px; padding: 16px 20px;
    box-shadow: 0 8px 18px rgba(0,0,0,.35); position: relative;
  }
  .ficha-entrada::before {
    content: ""; position: absolute; top: -12px; left: 50%; transform: translateX(-50%);
    width: 90px; height: 22px; border-radius: 6px; background: #9aa0a6; border: 2px solid #5f6368;
  }
  .ficha-entrada label { display: block; font-family: ui-monospace, monospace; font-size: 12.5px; margin: 10px 0 4px; color: #4a4433; }
  .ficha-entrada textarea {
    width: 100%; min-height: 74px; font-family: ui-monospace, monospace; font-size: 12px;
    background: #fffdf4; border: 1px solid #b3a67e; border-radius: 3px; padding: 7px;
  }
  .ficha-entrada button {
    margin-top: 12px; background: #b3261e; color: #fff8ea; border: none; border-radius: 4px;
    font-family: ui-monospace, monospace; font-weight: bold; letter-spacing: .06em;
    padding: 10px 16px; cursor: pointer; font-size: 14px;
  }
  .ficha-entrada button:hover { background: #8f1d17; }
  .msg { font-family: ui-monospace, monospace; font-size: 13px; margin-top: 10px; color: #b3261e; }
  footer { text-align: center; color: #dfe4cf; font-family: ui-monospace, monospace; font-size: 12.5px; margin-top: 26px; }
</style>
</head>
<body>
<div class="calcada">
  <span class="placa-rua">RUA DAS DEPENDÊNCIAS · Nº 708</span>
  <div class="cena">
    <aside class="guarita" aria-label="Guarita da portaria">
      <div class="toldo"></div>
      <div class="janela">
        <div class="luz" title="alerta da portaria"></div>
        <svg class="porteiro" viewBox="0 0 74 96" aria-hidden="true">
          <circle cx="37" cy="26" r="15" fill="#e8b98a"/>
          <rect x="20" y="8" width="34" height="10" rx="4" fill="#24402c"/>
          <rect x="30" y="2" width="14" height="9" rx="3" fill="#24402c"/>
          <path d="M12 96 L18 58 Q37 46 56 58 L62 96 Z" fill="#24402c"/>
          <rect x="31" y="60" width="12" height="17" rx="2" fill="#f4ecd8" stroke="#b3261e" stroke-width="2"/>
        </svg>
      </div>
      <div class="placa-portaria">
        <div class="numero">708</div>
        <div class="nome">PORTARIA · GUARDIÃO DE DEPENDÊNCIAS</div>
      </div>
      <p class="slogan">Crachá vencido não entra.</p>
      <div class="medidor">
        <span class="score" id="score">—</span><span class="nota" id="nota">?</span>
        <div class="veredito" id="veredito">abrindo o livro de visitas…</div>
      </div>
      <div class="cancela" id="cancela">
        <div class="poste"></div><div class="braco"></div>
        <button id="btn-cancela" type="button">levantar cancela</button>
      </div>
      <div class="quadro-chaves">
        <h3>QUADRO DE CHAVES — FILTRAR O LIVRO</h3>
        <span class="chave ativa" data-filtro="todas">todas</span>
        <span class="chave" data-filtro="vencidos">crachás vencidos</span>
        <span class="chave" data-filtro="ocorrencias">ocorrências</span>
        <span class="chave" data-filtro="em-dia">em dia</span>
      </div>
    </aside>

    <main class="livro" aria-label="Livro de visitas">
      <h1>Livro de visitas</h1>
      <div class="sub" id="projeto">carregando a demo…</div>
      <div class="resumo-linha" id="resumo">—</div>
      <div id="linhas"></div>
      <div class="ficha" id="ficha"></div>
    </main>
  </div>

  <div class="balcao">
    <section class="ocorrencias" aria-label="Livro de ocorrências">
      <h2>Livro de ocorrências</h2>
      <div id="ocorrencias">—</div>
    </section>
    <section class="ficha-entrada" aria-label="Ficha de entrada de visitante">
      <h2>Ficha de entrada</h2>
      <p style="margin:0;font-size:14px">Cole o <b>package.json</b> do seu projeto (e o lock, se tiver) e a portaria confere na hora — tudo local, via <span style="font-family:ui-monospace,monospace">POST /api/auditar</span>.</p>
      <label for="pj">package.json</label>
      <textarea id="pj" spellcheck="false">{"name":"meu-projeto","version":"1.0.0","dependencies":{"lodash":"^4.17.20","express":"^4.18.2"}}</textarea>
      <label for="lock">package-lock.json (opcional)</label>
      <textarea id="lock" spellcheck="false" placeholder="cole o lock v2/v3 aqui, ou deixe vazio e a portaria registra a ausência"></textarea>
      <label><input type="checkbox" id="usar-exemplo" checked> conferir contra o snapshot + avisos de exemplo (locais)</label>
      <button id="btn-auditar" type="button">REGISTRAR ENTRADA E CONFERIR CRACHÁS</button>
      <div class="msg" id="msg"></div>
    </section>
  </div>
  <footer>ARA 708 · roda só em 127.0.0.1 · snapshot e avisos são arquivos locais seus · nenhuma rede, nenhum visitante sai daqui</footer>
</div>

<script>
var relatorioAtual = null;
var filtroAtual = "todas";
var CARIMBOS = {
  "vulneravel": "OCORRÊNCIA", "major": "CRACHÁ VENCIDO", "minor": "RENOVAR",
  "patch": "CARIMBO", "em-dia": "EM DIA", "sem-registro": "SEM REGISTRO"
};
function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function passaFiltro(d) {
  if (filtroAtual === "vencidos") return d.situacao === "major" || d.situacao === "vulneravel";
  if (filtroAtual === "ocorrencias") return d.vulnerabilidades > 0;
  if (filtroAtual === "em-dia") return d.situacao === "em-dia";
  return true;
}
function desenhar(r) {
  relatorioAtual = r;
  var s = r.resumo;
  document.getElementById("score").textContent = s.score + "/100";
  document.getElementById("nota").textContent = s.nota;
  document.getElementById("veredito").textContent = s.veredito;
  document.getElementById("projeto").textContent =
    r.projeto.nome + "@" + r.projeto.versao +
    " · lock " + (r.fontes.lock ? "apresentado" : "AUSENTE") +
    " · snapshot local " + (r.fontes.registro ? "sim" : "não") +
    " · base local de avisos " + (r.fontes.avisos ? "sim" : "não");
  document.getElementById("resumo").textContent =
    s.declaradas + " declaradas · " + s.instaladas + " no lock · " +
    s.desatualizadas + " desatualizadas (" + s.major + " major, " + s.minor + " minor, " + s.patch + " patch) · " +
    s.vulnerabilidades + " vulnerabilidades · " + s.duplicadas + " duplicadas · " +
    s.rangesNaoFixadas + " ranges não fixadas";
  var html = "";
  r.dependencias.forEach(function (d, i) {
    if (!passaFiltro(d)) return;
    html += '<div class="linha-visita" data-i="' + i + '" role="button" tabindex="0">'
      + '<div class="quem"><span class="cracha ' + d.situacao + '"></span><b>' + esc(d.nome) + '</b> '
      + esc(d.instalada || "não entrou") + " → " + esc(d.maisRecente || "—")
      + '<div class="detalhe-linha">range ' + esc(d.range) + " · " + esc(d.tipo)
      + (d.licenca ? " · licença " + esc(d.licenca) : " · sem licença declarada")
      + (d.vulnerabilidades ? " · " + d.vulnerabilidades + " ocorrência(s)" : "")
      + "</div></div>"
      + '<span class="carimbo ' + d.situacao + '">' + CARIMBOS[d.situacao] + "</span></div>";
  });
  document.getElementById("linhas").innerHTML =
    html || '<p style="font-family:ui-monospace,monospace">nenhum visitante neste filtro.</p>';
  var linhas = document.querySelectorAll(".linha-visita");
  linhas.forEach(function (el) {
    el.addEventListener("click", function () { abrirFicha(Number(el.getAttribute("data-i"))); });
  });
  var oc = "";
  if (!r.vulnerabilidades.length) oc = '<div class="ocorrencia">nenhuma ocorrência registrada na base local. Portaria tranquila.</div>';
  r.vulnerabilidades.forEach(function (v) {
    oc += '<div class="ocorrencia"><span class="sev ' + v.severidade + '">[' + esc(v.severidade.toUpperCase()) + "]</span> "
      + esc(v.id) + " · <b>" + esc(v.pacote) + "@" + esc(v.versao) + "</b> — " + esc(v.titulo)
      + (v.corrigidaEm ? " (corrigida em " + esc(v.corrigidaEm) + ")" : "") + "</div>";
  });
  r.achados.filter(function (a) { return a.tipo !== "vulnerabilidade" && !a.tipo.startsWith("atualizacao-"); })
    .forEach(function (a) {
      oc += '<div class="ocorrencia"><span class="sev ' + a.severidade + '">[' + esc(a.severidade.toUpperCase()) + "]</span> " + esc(a.detalhe) + "</div>";
    });
  document.getElementById("ocorrencias").innerHTML = oc;
  document.getElementById("ficha").className = "ficha";
}
function abrirFicha(i) {
  var d = relatorioAtual.dependencias[i];
  var ficha = document.getElementById("ficha");
  ficha.innerHTML = "<h3>Ficha do visitante: " + esc(d.nome) + "</h3>"
    + "range declarado: " + esc(d.range) + " (" + esc(d.tipo) + ")<br>"
    + "versão que entrou (lock): " + esc(d.instalada || "não consta no lock") + "<br>"
    + "mais recente no snapshot local: " + esc(d.maisRecente || "fora do snapshot") + "<br>"
    + "salto de atualização: " + esc(d.atualizacao) + "<br>"
    + "licença: " + esc(d.licenca || "não declarada") + "<br>"
    + "ocorrências na base local: " + d.vulnerabilidades + "<br>"
    + "carimbo da portaria: <b>" + CARIMBOS[d.situacao] + "</b>";
  ficha.className = "ficha aberta";
}
document.querySelectorAll(".chave").forEach(function (el) {
  el.addEventListener("click", function () {
    document.querySelectorAll(".chave").forEach(function (c) { c.classList.remove("ativa"); });
    el.classList.add("ativa");
    filtroAtual = el.getAttribute("data-filtro");
    if (relatorioAtual) desenhar(relatorioAtual);
  });
});
document.getElementById("btn-cancela").addEventListener("click", function () {
  var c = document.getElementById("cancela");
  c.classList.toggle("aberta");
  this.textContent = c.classList.contains("aberta") ? "baixar cancela" : "levantar cancela";
});
document.getElementById("btn-auditar").addEventListener("click", function () {
  var msg = document.getElementById("msg");
  msg.textContent = "conferindo crachás…";
  fetch("/api/auditar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      packageJson: document.getElementById("pj").value,
      lock: document.getElementById("lock").value || null,
      usarExemplo: document.getElementById("usar-exemplo").checked
    })
  }).then(function (r) { return r.json().then(function (d) { return { status: r.status, dados: d }; }); })
    .then(function (r) {
      if (r.status !== 200) { msg.textContent = "portaria recusou: " + (r.dados.erro || r.status); return; }
      msg.textContent = "";
      desenhar(r.dados);
      window.scrollTo({ top: 0, behavior: "smooth" });
    })
    .catch(function (e) { msg.textContent = "erro ao chamar a portaria: " + e.message; });
});
fetch("/api/demo").then(function (r) { return r.json(); }).then(desenhar)
  .catch(function (e) {
    document.getElementById("veredito").textContent = "não consegui abrir o livro: " + e.message;
  });
</script>
</body>
</html>
`;
}
