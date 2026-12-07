// Bolão F1 2026 — Etapa 4 (site estático, vanilla JS)

// Equipes por temporada — docs/data/equipes.json, gerado pelo site.py a partir
// de data/equipes.json (nome e cor curados por ano) + results/<round>.json
// (equipe de cada piloto em cada quali, da Jolpica):
//   { ano: { equipes: { chave: {nome, cor} }, pilotos: { cod: { chave: qualis } } } }
// chave = nome da equipe na Jolpica. Carregado no início do main().
let EQUIPES = {};
const COR_EQUIPE_PADRAO = "#9aa0a8";

function infoEquipe(chave, ano) {
  return EQUIPES[String(ano)]?.equipes?.[chave] || { nome: chave || "", cor: COR_EQUIPE_PADRAO };
}

// Chaves das equipes do piloto no ano, da que ele mais correu para a que menos.
function chavesEquipesPiloto(codigo, ano) {
  const cont = EQUIPES[String(ano)]?.pilotos?.[codigo] || {};
  return Object.keys(cont).sort((a, b) => cont[b] - cont[a]);
}

// Nome/cor da equipe principal (mais qualis) do piloto num ano.
function equipePilotoNoAno(codigo, ano) {
  const chave = chavesEquipesPiloto(codigo, ano)[0];
  return chave ? infoEquipe(chave, ano).nome : "";
}

function corPilotoNoAno(codigo, ano) {
  const chave = chavesEquipesPiloto(codigo, ano)[0];
  return chave ? infoEquipe(chave, ano).cor : COR_EQUIPE_PADRAO;
}

// Cor do piloto na temporada exibida.
function corPiloto(codigo) {
  return corPilotoNoAno(codigo, TEMPORADA);
}

// Uma cor por equipe (pelo nome do ano) que o piloto defendeu nas temporadas
// do site, incluindo troca no meio do ano; a mesma equipe em anos diferentes
// conta uma vez, com o tom mais recente. Ordem cronológica.
function coresEquipesPiloto(cod, anosFiltro = null) {
  let anos = Object.keys(EQUIPES).sort();
  if (anosFiltro) {
    const permitidos = new Set(anosFiltro.map(String));
    anos = anos.filter((a) => permitidos.has(a));
  }
  const porNome = new Map(); // nome -> cor (Map mantém a ordem de chegada)
  for (const ano of anos) {
    for (const chave of Object.keys(EQUIPES[ano].pilotos?.[cod] || {})) {
      const { nome, cor } = infoEquipe(chave, ano);
      porNome.set(nome, cor);
    }
  }
  return [...porNome.values()];
}

// Chip do piloto com uma ou mais bolinhas (uma por equipe pela qual passou).
// Com `anosFiltro`, considera só as equipes das temporadas informadas (ex.:
// só os anos em que um jogador específico apostou nesse piloto).
function chipPilotoEquipes(cod, anosFiltro = null) {
  const cores = coresEquipesPiloto(cod, anosFiltro);
  const paleta = cores.length ? cores : [corPiloto(cod)];
  return el("span", { class: "piloto-chip" }, [
    el(
      "span",
      { class: "piloto-bolinhas" },
      paleta.map((c) => el("span", { class: "piloto-bolinha", style: `background:${c}` }))
    ),
    cod,
  ]);
}

// Paleta cíclica para linhas de jogador nos gráficos (decorativo, sem relação com equipes).
const PALETA_JOGADOR = [
  "#e10600", "#1e9e5a", "#3671C6", "#FF8000", "#c99a00",
  "#8e44ad", "#00b8d9", "#e91e63", "#795548", "#009688",
  "#607d8b", "#ff5722",
];

function corJogador(indice) {
  return PALETA_JOGADOR[indice % PALETA_JOGADOR.length];
}

function corCss(variavel) {
  return getComputedStyle(document.documentElement).getPropertyValue(variavel).trim();
}

// Temporada exibida. Os dados do site vivem em ./data/<ano>/ (uma pasta por
// temporada); ./data/seasons.json lista as disponíveis + o formato de cada uma,
// e ./data/hall_of_fame.json é comum a todas.
//
// Sem ?ano na URL → temporada corrente (seasons.atual). Com ?ano=YYYY de uma
// temporada anterior → "modo histórico": título vira o ano + badge HISTÓRICO,
// botão "voltar", sub-aba Simulador some, e as visualizações se adaptam ao
// formato daquele ano (FORMATO: top5 vs top6, com/sem piloto da rodada, etc.).
let TEMPORADA = "2026";
let SEASONS = null;
let FORMATO = { top_n: 6, bonus: true, bonus_points: 1, compensation: true, max_points: 13 };
let MODO_HISTORICO = false;
let calendarGlobal = null;

function anoPedido() {
  const p = new URLSearchParams(location.search).get("ano");
  return p && /^\d{4}$/.test(p) ? p : null;
}

// Edição da "Gazeta do Bolão" (boletim de fim de temporada) por ano: o botão
// "Acessar a Gazeta" aparece ao lado do título só na página geral desse ano.
const GAZETAS = {
  2021: "./gazeta/2021.html",
  2022: "./gazeta/2022.html",
  2023: "./gazeta/2023.html",
  2024: "./gazeta/2024.html",
  2025: "./gazeta/2025.html",
  2026: "./gazeta/2026.html",
};

function entradaTemporada(ano = TEMPORADA) {
  return (SEASONS?.temporadas || []).find((t) => String(t.ano) === String(ano));
}

async function carregarJson(caminho) {
  const resp = await fetch(caminho);
  if (!resp.ok) throw new Error(`Falha ao buscar ${caminho}: ${resp.status}`);
  return resp.json();
}

// Caminho de um JSON de dados da temporada ativa (ex.: caminhoDados("standings")).
function caminhoDados(nome) {
  return `./data/${TEMPORADA}/${nome}.json`;
}

function el(tag, props = {}, filhos = []) {
  const node = document.createElement(tag);
  for (const [chave, valor] of Object.entries(props)) {
    if (chave === "class") node.className = valor;
    else if (chave === "html") node.innerHTML = valor;
    else node.setAttribute(chave, valor);
  }
  for (const filho of filhos) {
    if (filho == null) continue;
    node.appendChild(typeof filho === "string" ? document.createTextNode(filho) : filho);
  }
  return node;
}

const SVG_NS = "http://www.w3.org/2000/svg";

// Igual ao `el()`, mas no namespace SVG (createElement não serve para <svg>).
function svgEl(tag, props = {}, filhos = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [chave, valor] of Object.entries(props)) node.setAttribute(chave, valor);
  for (const filho of filhos) {
    if (filho == null) continue;
    node.appendChild(typeof filho === "string" ? document.createTextNode(filho) : filho);
  }
  return node;
}

function chipPiloto(codigo) {
  return el("span", { class: "piloto-chip" }, [
    el("span", { class: "piloto-bolinha", style: `background:${corPiloto(codigo)}` }),
    codigo,
  ]);
}

// Links das tabelas da temporada para os perfis (?jogador / ?piloto).
function linkJogador(id, filhos) {
  return el("a", { class: "link-perfil", href: `?jogador=${encodeURIComponent(id)}` }, filhos);
}

// Só vira link o piloto que está no grid real da temporada exibida (tem perfil
// garantido); código de palpite com erro de digitação (ex.: "LEV") fica texto.
let _pilotosComPerfil = null;
function pilotoTemPerfil(codigo) {
  if (!resultsGlobais) return false;
  if (!_pilotosComPerfil) {
    _pilotosComPerfil = new Set(Object.values(resultsGlobais.rounds).flatMap((r) => r.order));
  }
  return _pilotosComPerfil.has(codigo);
}

function chipPilotoLink(codigo) {
  const chip = chipPiloto(codigo);
  if (!pilotoTemPerfil(codigo)) return chip;
  return el("a", { class: "link-perfil", href: `?piloto=${encodeURIComponent(codigo)}` }, [chip]);
}

// `max` é o teto de pontos daquele tipo de acerto (2 no top6, 1 no piloto da
// rodada) — sem ele, `pts` já corresponde ao nível de cor (comportamento do
// top6, onde 0/1/2 pt = nível 0/1/2). Com `max`, quem bate o teto vira
// nível 2 (verde) mesmo que o teto seja 1, como no piloto da rodada.
function badgePonto(pts, max) {
  const nivel = max == null ? pts : pts >= max ? 2 : pts > 0 ? 1 : 0;
  return el("span", { class: `ponto-badge ponto-${nivel}` }, [`${pts}pt`]);
}

// ---------- Ranking ----------

function renderRanking(standings) {
  const container = document.getElementById("ranking-container");
  const tabela = el("table", { class: "ranking-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["#"]),
        el("th", {}, ["Jogador"]),
        el("th", { class: "num" }, ["Pontos"]),
        el("th", { class: "num" }, ["Média/Corrida"]),
        FORMATO.bonus ? el("th", { class: "num" }, ["Pontos Extra"]) : null,
        el("th", { class: "num" }, ["Rodadas"]),
      ]),
    ]),
  ]);

  const tbody = el("tbody");
  const medalhas = { 1: "🥇", 2: "🥈", 3: "🥉" };

  for (const jogador of standings.players) {
    const nomeCell = el("td", {}, [linkJogador(jogador.player_id, [jogador.name])]);
    if (jogador.compensation_total) {
      nomeCell.appendChild(
        el("span", { class: "compensacao-nota" }, [
          `+${jogador.compensation_total} pt de compensação (${jogador.compensated_rounds.length} rodada(s) sem palpite)`,
        ])
      );
    }
    tbody.appendChild(
      el("tr", {}, [
        el("td", { class: "pos-medalha" }, [medalhas[jogador.position] || String(jogador.position)]),
        nomeCell,
        el("td", { class: "num" }, [String(jogador.total)]),
        el("td", { class: "num" }, [jogador.avg_points.toFixed(1)]),
        FORMATO.bonus ? el("td", { class: "num" }, [String(jogador.bonus_total)]) : null,
        el("td", { class: "num" }, [String(jogador.rounds_played)]),
      ])
    );
  }
  tabela.appendChild(tbody);
  container.replaceChildren(tabela);
}

// ---------- Ranking / Corridas (última contabilizada + próxima) ----------

function formatarDataBR(dataISO) {
  if (!dataISO) return "";
  const [ano, mes, dia] = dataISO.split("-");
  return `${dia}/${mes}/${ano}`;
}

function formatarQualiBrasilia(qualiUtcISO) {
  if (!qualiUtcISO) return null;
  const data = new Date(qualiUtcISO);
  const formatado = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
  return formatado;
}

function cardCorrida(titulo, race, extra) {
  return el("div", { class: "corrida-card" }, [
    el("div", { class: "corrida-card__titulo" }, [titulo]),
    el("div", { class: "corrida-card__corrida" }, [`R${race.round} · ${race.race}`]),
    extra ? el("div", { class: "corrida-card__extra" }, [extra]) : null,
  ]);
}

function cardInfo(titulo, valor, extra) {
  return el("div", { class: "corrida-card" }, [
    el("div", { class: "corrida-card__titulo" }, [titulo]),
    el("div", { class: "corrida-card__corrida" }, [valor]),
    extra ? el("div", { class: "corrida-card__extra" }, [extra]) : null,
  ]);
}

// slug do circuito (circuitId da Jolpica) -> país + ISO2 (bandeira em
// docs/flags/<iso>.svg, Twemoji CC-BY 4.0, versionadas no repo) + nome do
// traçado. Puramente para a faixa de calendário do Ranking/Geral (decorativo).
const CIRCUITOS = {
  albert_park:   { pais: "Austrália",       iso: "au", nome: "Albert Park" },
  shanghai:      { pais: "China",           iso: "cn", nome: "Shanghai" },
  suzuka:        { pais: "Japão",           iso: "jp", nome: "Suzuka" },
  bahrain:       { pais: "Bahrein",         iso: "bh", nome: "Sakhir" },
  jeddah:        { pais: "Arábia Saudita",  iso: "sa", nome: "Jeddah" },
  miami:         { pais: "Estados Unidos",  iso: "us", nome: "Miami" },
  imola:         { pais: "Itália",          iso: "it", nome: "Imola" },
  monaco:        { pais: "Mônaco",          iso: "mc", nome: "Monte Carlo" },
  catalunya:     { pais: "Espanha",         iso: "es", nome: "Barcelona-Catalunya" },
  villeneuve:    { pais: "Canadá",          iso: "ca", nome: "Gilles Villeneuve" },
  red_bull_ring: { pais: "Áustria",         iso: "at", nome: "Red Bull Ring" },
  silverstone:   { pais: "Reino Unido",     iso: "gb", nome: "Silverstone" },
  hungaroring:   { pais: "Hungria",         iso: "hu", nome: "Hungaroring" },
  spa:           { pais: "Bélgica",         iso: "be", nome: "Spa-Francorchamps" },
  zandvoort:     { pais: "Holanda",         iso: "nl", nome: "Zandvoort" },
  monza:         { pais: "Itália",          iso: "it", nome: "Monza" },
  madring:       { pais: "Espanha",         iso: "es", nome: "Madring (Madri)" },
  baku:          { pais: "Azerbaijão",      iso: "az", nome: "Baku" },
  sepang:        { pais: "Malásia",         iso: "my", nome: "Sepang" },
  marina_bay:    { pais: "Singapura",       iso: "sg", nome: "Marina Bay" },
  americas:      { pais: "Estados Unidos",  iso: "us", nome: "Circuit of the Americas" },
  rodriguez:     { pais: "México",          iso: "mx", nome: "Hermanos Rodríguez" },
  interlagos:    { pais: "Brasil",          iso: "br", nome: "Interlagos" },
  vegas:         { pais: "Estados Unidos",  iso: "us", nome: "Las Vegas Strip" },
  losail:        { pais: "Catar",           iso: "qa", nome: "Lusail" },
  yas_marina:    { pais: "Emirados Árabes", iso: "ae", nome: "Yas Marina" },
  istanbul:      { pais: "Turquia",         iso: "tr", nome: "Istanbul Park" },
  sochi:         { pais: "Rússia",          iso: "ru", nome: "Sochi Autodrom" },
  portimao:      { pais: "Portugal",        iso: "pt", nome: "Algarve (Portimão)" },
  ricard:        { pais: "França",          iso: "fr", nome: "Paul Ricard" },
};

// Faixa fina de bandeiras (uma por corrida do calendário), acima dos cards do
// Ranking/Geral. Na temporada atual, as corridas já contabilizadas ficam
// escurecidas; em temporadas passadas, todas normais.
function renderFaixaCalendario(standings, calendar) {
  const alvo = document.getElementById("corridas-flags");
  if (!alvo) return;
  const races = (calendar?.races || []).slice().sort((a, b) => a.round - b.round);
  const consolidadas = new Set((standings?.rounds || []).map((r) => r.round));
  alvo.replaceChildren(
    ...races.map((r) => {
      const info = CIRCUITOS[r.circuit] || { pais: r.race, iso: null, nome: r.race };
      const passada = !MODO_HISTORICO && consolidadas.has(r.round);
      const quali = r.qualifying_utc
        ? formatarQualiBrasilia(r.qualifying_utc)
        : r.date
        ? `quali no fim de semana de ${formatarDataBR(r.date)}`
        : "data a confirmar";
      const item = el(
        "span",
        {
          class: "corridas-flags__item" + (passada ? " corridas-flags__item--passada" : ""),
          tabindex: "0",
          role: "img",
          "aria-label": `R${r.round} ${info.pais}`,
        },
        [
          info.iso
            ? el("img", { src: `./flags/${info.iso}.svg`, alt: "", loading: "lazy", "aria-hidden": "true" })
            : "🏁",
        ]
      );
      const texto = `R${r.round} · ${info.pais}\n${info.nome}\nQuali: ${quali}`;
      const mostra = (e) => mostrarFaixaTooltip(texto, e.currentTarget);
      item.addEventListener("mouseenter", mostra);
      item.addEventListener("focus", mostra);
      item.addEventListener("mouseleave", esconderFaixaTooltip);
      item.addEventListener("blur", esconderFaixaTooltip);
      return item;
    })
  );
}

let _faixaTooltipEl = null;
function mostrarFaixaTooltip(texto, alvo) {
  if (!_faixaTooltipEl) {
    _faixaTooltipEl = el("div", { class: "faixa-tooltip", role: "tooltip" });
    document.body.appendChild(_faixaTooltipEl);
  }
  _faixaTooltipEl.replaceChildren(
    ...texto.split("\n").map((linha, i) =>
      el("div", { class: i === 0 ? "faixa-tooltip__titulo" : "faixa-tooltip__linha" }, [linha])
    )
  );
  _faixaTooltipEl.hidden = false;
  const r = alvo.getBoundingClientRect();
  const tt = _faixaTooltipEl.getBoundingClientRect();
  let left = r.left + r.width / 2 - tt.width / 2 + window.scrollX;
  left = Math.max(8, Math.min(left, window.scrollX + document.documentElement.clientWidth - tt.width - 8));
  _faixaTooltipEl.style.left = `${left}px`;
  // Acima do alvo por padrão; abaixo quando não há espaço (ex.: cabeçalho de tabela).
  const acima = r.top - tt.height - 8 >= 0;
  _faixaTooltipEl.style.top = `${
    (acima ? r.top - tt.height - 8 : r.bottom + 8) + window.scrollY
  }px`;
}
function esconderFaixaTooltip() {
  if (_faixaTooltipEl) _faixaTooltipEl.hidden = true;
}

function renderCorridas(standings, calendar) {
  renderFaixaCalendario(standings, calendar);
  const container = document.getElementById("corridas-cards");

  if (MODO_HISTORICO) {
    const entrada = entradaTemporada() || {};
    const totalTxt = entrada.rodadas_totais
      ? `de ${entrada.rodadas_totais} no calendário`
      : "";
    container.replaceChildren(
      cardInfo("Rodadas contabilizadas", String(standings.rounds.length), totalTxt),
      cardInfo("Jogadores competindo", String(standings.players.length), "no ranking da temporada")
    );
    return;
  }

  const rounds = standings.rounds.slice().sort((a, b) => a.round - b.round);
  const ultima = rounds[rounds.length - 1];
  const consolidadas = new Set(rounds.map((r) => r.round));
  const proxima = calendar.races
    .slice()
    .sort((a, b) => a.round - b.round)
    .find((r) => !consolidadas.has(r.round));

  const cards = [];
  if (ultima) {
    cards.push(cardCorrida("Última corrida contabilizada", ultima, formatarDataBR(ultima.date)));
  }
  if (proxima) {
    const horario = formatarQualiBrasilia(proxima.qualifying_utc);
    cards.push(
      cardCorrida(
        "Próxima corrida",
        proxima,
        horario ? `Quali: ${horario} — prazo para apostar` : "Data do quali ainda não divulgada"
      )
    );
  }
  container.replaceChildren(...cards);
}

function renderTabelaCorridas(standings) {
  const container = document.getElementById("corridas-tabela-container");
  const rounds = standings.rounds.slice().sort((a, b) => a.round - b.round);

  const tabela = el("table", { class: "corridas-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Jogador"]),
        ...rounds.map((r) =>
          el("th", { class: "num" }, [
            el("span", { class: "corridas-tabela__rodada" }, [`R${r.round}`]),
            el("span", { class: "corridas-tabela__corrida" }, [r.race]),
          ])
        ),
        el("th", { class: "num" }, ["Total"]),
      ]),
    ]),
  ]);

  const tbody = el("tbody");
  for (const jogador of standings.players) {
    const celulas = rounds.map((r) => {
      const compensou = jogador.compensated_rounds.includes(r.round);
      const valor = compensou ? r.min_score : jogador.per_round[r.round];
      if (valor == null) return el("td", { class: "num" }, ["–"]);
      return el(
        "td",
        { class: compensou ? "num corridas-tabela__compensado" : "num" },
        [String(valor)]
      );
    });
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [linkJogador(jogador.player_id, [jogador.name])]),
        ...celulas,
        el("td", { class: "num corridas-tabela__total" }, [String(jogador.total)]),
      ])
    );
  }
  tabela.appendChild(tbody);
  container.replaceChildren(tabela);
}

// ---------- Ranking / Geral — pontuação da corrida (por jogador) ----------

function celPalpite(guess, points) {
  return el("div", { class: "corrida-detalhe-cel" }, [chipPiloto(guess), badgePonto(points)]);
}

function celBonusPalpite(pos, points) {
  return el("div", { class: "corrida-detalhe-cel" }, [
    el("span", { class: "corrida-detalhe-cel__pos" }, [`P${pos}`]),
    badgePonto(points, FORMATO.bonus_points),
  ]);
}

// ---------- Pilotos da rodada (um ou mais) ----------
// Rodada normal tem um piloto da rodada (`bonus_driver`/`bonus_guess`). Rodada
// especial com mais de um (Interlagos 2026: Bortoleto e Câmara) traz
// `bonus_drivers` + `max_points` na rodada do standings e `bonus_detail` em cada
// palpite (ver contexto/etapas/etapa-3). Todo lugar do ponto extra passa por aqui.

// Lista de códigos dos pilotos da rodada (roundInfo do standings ou palpite do bets).
function pilotosDaRodada(info) {
  if (info?.bonus_drivers?.length) return info.bonus_drivers;
  if (info?.bonus_detail?.length) return info.bonus_detail.map((b) => b.driver);
  return info?.bonus_driver ? [info.bonus_driver] : [];
}

// Chutes de um palpite (bets.players[id].rounds[r]): um item por piloto da rodada.
function chutesBonus(rodada) {
  if (rodada?.bonus_detail?.length) return rodada.bonus_detail;
  return [{
    driver: rodada.bonus_driver,
    guess: rodada.bonus_guess,
    real_pos: rodada.bonus_real_pos,
    points: rodada.bonus_points,
  }];
}

// Máximo de pontos da rodada (14 na rodada com dois pilotos; senão o do formato).
function maxPontosRodada(info) {
  return info?.max_points ?? FORMATO.max_points;
}

// Pontos a mais no teto das rodadas palpitadas que valem mais que o formato
// (rodada com dois pilotos da rodada vale 14 em vez de 13). `perRound` = chaves
// de rodada do standings.players[].per_round.
function tetoExtraRodadas(st, perRound) {
  const base = Number(st?.format?.max_points) || 0;
  let extra = 0;
  for (const rodada of Object.keys(perRound || {})) {
    const info = (st?.rounds || []).find((r) => String(r.round) === String(rodada));
    if (info?.max_points != null) extra += Number(info.max_points) - base;
  }
  return extra;
}

// Aviso da rodada especial com mais de um piloto da rodada (null nas normais).
function avisoPilotosDaRodada(info) {
  const pilotos = pilotosDaRodada(info);
  if (pilotos.length < 2) return null;
  return el("p", { class: "aviso-pilotos-rodada" }, [
    el("strong", {}, [`⭐ Rodada especial: ${pilotos.length} pilotos da rodada`]),
    ` (${pilotos.join(" e ")}) — 1 pt por posição exata de cada um; máximo ${maxPontosRodada(info)} pts.`,
  ]);
}

function celVazia() {
  return el("span", { class: "corrida-detalhe-vazio", title: "Não apostou nesta rodada" }, ["–"]);
}

function popularSelectCorridaDetalhe(standings) {
  const select = document.getElementById("select-corrida-detalhe");
  const rounds = standings.rounds.slice().sort((a, b) => a.round - b.round);
  select.replaceChildren(
    ...rounds.map((r) => el("option", { value: String(r.round) }, [`R${r.round} · ${r.race}`]))
  );
  return rounds;
}

function renderCorridaDetalhe(roundNumber, standings, bets, results) {
  const wrap = document.getElementById("corrida-detalhe-tabela-wrap");
  const roundInfo = standings.rounds.find((r) => r.round === roundNumber);
  const resultado = results.rounds[String(roundNumber)];
  if (!roundInfo || !resultado) {
    wrap.replaceChildren(el("p", { class: "status" }, ["Sem resultado para esta corrida."]));
    return;
  }

  const realTop6 = resultado.order.slice(0, FORMATO.top_n);
  const pilotosBonus = pilotosDaRodada(roundInfo);

  const totalRodadaJogador = (jogador) =>
    jogador.compensated_rounds.includes(roundNumber)
      ? roundInfo.min_score
      : jogador.per_round[roundNumber] ?? null;

  const tabela = el("table", { class: "corrida-detalhe-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Pos"]),
        el("th", {}, ["Resultado"]),
        ...standings.players.map((j) =>
          el("th", { title: j.name }, [
            linkJogador(j.player_id, [el("span", { class: "corrida-detalhe-th__nome" }, [j.name.split(" ")[0]])]),
            el("span", { class: "corrida-detalhe-th__total" }, [
              totalRodadaJogador(j) == null ? "–" : `${totalRodadaJogador(j)} pts`,
            ]),
          ])
        ),
      ]),
    ]),
  ]);

  const tbody = el("tbody");

  realTop6.forEach((codigoReal, indice) => {
    const pos = indice + 1;
    tbody.appendChild(
      el("tr", {}, [
        el("td", { class: "corrida-detalhe-rotulo" }, [`P${pos}`]),
        el("td", {}, [chipPilotoLink(codigoReal)]),
        ...standings.players.map((jogador) => {
          const rodada = bets.players[jogador.player_id]?.rounds[roundNumber];
          if (!rodada) return el("td", {}, [celVazia()]);
          const linha = rodada.top6_detail[indice];
          return el("td", {}, [celPalpite(linha.guess, linha.points)]);
        }),
      ])
    );
  });

  if (FORMATO.bonus) {
    pilotosBonus.forEach((bonusDriver, i) => {
      const bonusRealPos = resultado.order.indexOf(bonusDriver) + 1;
      tbody.appendChild(
        el("tr", {}, [
          el("td", { class: "corrida-detalhe-rotulo" }, [
            el("span", {}, [pilotosBonus.length > 1 ? `Piloto ${i + 1}` : "Piloto"]),
            chipPilotoLink(bonusDriver),
          ]),
          el("td", {}, [bonusRealPos ? `P${bonusRealPos}` : "–"]),
          ...standings.players.map((jogador) => {
            const rodada = bets.players[jogador.player_id]?.rounds[roundNumber];
            if (!rodada) return el("td", {}, [celVazia()]);
            const chute = chutesBonus(rodada)[i];
            if (!chute) return el("td", {}, [celVazia()]);
            return el("td", {}, [celBonusPalpite(chute.guess, chute.points)]);
          }),
        ])
      );
    });
  }

  tabela.appendChild(tbody);
  const aviso = FORMATO.bonus ? avisoPilotosDaRodada(roundInfo) : null;
  wrap.replaceChildren(...(aviso ? [aviso, tabela] : [tabela]));
}

// ---------- Ranking / Geral — copiar texto p/ WhatsApp ----------

// Emoji de posição: 1️⃣.. 🔟 fixos (bate com o formato clássico das mensagens);
// a partir do 11º, concatena os emojis de dígito (1️⃣1️⃣, 1️⃣2️⃣...).
const EMOJI_POSICAO_FIXA = ["", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
const EMOJI_DIGITO = ["0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣"];

function emojiPosicao(pos) {
  if (pos <= 10) return EMOJI_POSICAO_FIXA[pos];
  return String(pos)
    .split("")
    .map((d) => EMOJI_DIGITO[Number(d)])
    .join("");
}

// Rodada mais antiga em que o jogador tem palpite real registrado (não conta
// compensação) — usada só pra saber se ele estreou na última rodada.
function primeiraRodadaApostada(jogador) {
  const rodadas = Object.keys(jogador.per_round).map(Number);
  return rodadas.length ? Math.min(...rodadas) : null;
}

// Texto no formato clássico do WhatsApp (ver contexto/etapas/etapa-4-site.md, botões "Copiar") com a classificação
// da temporada: posição, pontos, variação de posição desde a rodada anterior
// (🆕 se estreou nela), nº de rodadas apostadas e pontos extra (piloto da
// rodada). A variação reaproveita `construirDadosTemporada` (mesmo cálculo de
// posição por rodada usado nos gráficos de Corridas).
function gerarTextoRanking(standings) {
  const dados = construirDadosTemporada(standings);
  const indiceUltima = dados.rounds.length - 1;
  const ultimaRodada = dados.rounds[indiceUltima];

  const linhas = [`Classificação Bolão ${standings.season}`, ""];

  for (const jogador of standings.players) {
    const estreouAgora = ultimaRodada && primeiraRodadaApostada(jogador) === ultimaRodada.round;
    let variacao;
    if (estreouAgora) {
      variacao = "🆕";
    } else {
      const posicoes = dados.posicoesRanking.get(jogador.player_id) || [];
      const atual = posicoes[indiceUltima];
      const anterior = posicoes[indiceUltima - 1];
      if (atual == null || anterior == null) {
        variacao = "⏸️";
      } else {
        const delta = anterior - atual;
        if (delta > 0) variacao = `🔼 ${delta}`;
        else if (delta < 0) variacao = `🔽 ${-delta}`;
        else variacao = "⏸️";
      }
    }
    linhas.push(
      `${emojiPosicao(jogador.position)} ${jogador.name} 🅿️ ${jogador.total} ${variacao} 🔄 ${jogador.rounds_played} *️⃣ ${jogador.bonus_total}`
    );
  }

  return linhas.join("\n");
}

// Texto no formato clássico do WhatsApp com a pontuação de uma corrida:
// nome + pontos, um por linha, na ordem real em que os palpites chegaram
// naquela rodada (`bet_order`, gerado pelo bolao/site.py a partir da ordem
// dos blocos no texto original — não a ordem do ranking). Só entra quem
// realmente apostou na rodada.
function gerarTextoCorrida(roundNumber, standings) {
  const roundInfo = standings.rounds.find((r) => r.round === roundNumber);
  if (!roundInfo) return "";
  const porId = new Map(standings.players.map((j) => [j.player_id, j]));
  const linhas = [`Resultado Qualify ${roundInfo.race}`, ""];
  for (const playerId of roundInfo.bet_order || []) {
    const jogador = porId.get(playerId);
    if (!jogador) continue;
    linhas.push(`${jogador.name} ${jogador.per_round[String(roundNumber)]}`);
  }
  return linhas.join("\n");
}

// Copia pro clipboard e dá feedback visual no botão (fallback com textarea
// pra navegadores/contextos sem Clipboard API, ex. alguns webviews).
async function copiarTexto(texto, botao) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch (erro) {
    const area = document.createElement("textarea");
    area.value = texto;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
  const textoOriginal = botao.textContent;
  botao.textContent = "✅ Copiado!";
  botao.classList.add("btn-copiar--copiado");
  setTimeout(() => {
    botao.textContent = textoOriginal;
    botao.classList.remove("btn-copiar--copiado");
  }, 1500);
}

// ---------- Ranking / Simulador ----------

// Estado vivo da simulação: média editável por jogador (inicia = avg_points
// real) e nº de rodadas restantes na temporada (calendar - já consolidadas).
let simuladorEstado = null;

function calcularRodadasRestantes(standings, calendar) {
  const consolidadas = new Set(standings.rounds.map((r) => r.round));
  return calendar.races.filter((r) => !consolidadas.has(r.round)).length;
}

function construirProjecoesSimulador() {
  const { standings, mediaSimulada, rodadasRestantes, rodadasJaRodadas } = simuladorEstado;
  const posicaoAtual = new Map(standings.players.map((j) => [j.player_id, j.position]));
  const totalTemporada = rodadasJaRodadas + rodadasRestantes;

  const linhas = standings.players.map((jogador) => {
    const mediaAtual = jogador.avg_points;
    const mediaFinalSimulada = mediaSimulada.get(jogador.player_id);
    // Média final pondera o que já rodou (média real) com o que falta (média
    // simulada), pelo nº de rodadas de cada lado — não é a média simulada
    // "pura", que só vale para as rodadas futuras.
    const mediaFinal =
      totalTemporada > 0
        ? (mediaAtual * rodadasJaRodadas + mediaFinalSimulada * rodadasRestantes) / totalTemporada
        : mediaAtual;
    const projecao = jogador.total + mediaFinalSimulada * rodadasRestantes;
    return { jogador, mediaAtual, mediaFinal, projecao };
  });

  linhas.sort((a, b) => b.projecao - a.projecao || a.jogador.player_id.localeCompare(b.jogador.player_id));
  linhas.forEach((linha, indice) => {
    linha.posicaoSimulada = indice + 1;
    linha.deltaPosicao = posicaoAtual.get(linha.jogador.player_id) - linha.posicaoSimulada;
  });
  return linhas;
}

function badgeDeltaPosicao(delta) {
  if (delta === 0) return el("span", { class: "delta-posicao delta-posicao--igual" }, ["="]);
  const classe = delta > 0 ? "delta-posicao--sobe" : "delta-posicao--desce";
  const seta = delta > 0 ? "▲" : "▼";
  return el("span", { class: `delta-posicao ${classe}` }, [`${seta} ${Math.abs(delta)}`]);
}

function renderTabelaSimulador() {
  const container = document.getElementById("simulador-tabela-container");
  const linhas = construirProjecoesSimulador();
  const medalhas = { 1: "🥇", 2: "🥈", 3: "🥉" };

  const tabela = el("table", { class: "ranking-tabela simulador-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["#"]),
        el("th", {}, ["Jogador"]),
        el("th", { class: "num" }, ["Pontos atuais"]),
        el("th", { class: "num" }, ["Média atual"]),
        el("th", { class: "num" }, ["Média final"]),
        el("th", { class: "num" }, ["Projeção final"]),
        el("th", { class: "num" }, ["Δ posição"]),
      ]),
    ]),
  ]);

  const tbody = el("tbody");
  for (const linha of linhas) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", { class: "pos-medalha" }, [medalhas[linha.posicaoSimulada] || String(linha.posicaoSimulada)]),
        el("td", {}, [linkJogador(linha.jogador.player_id, [linha.jogador.name])]),
        el("td", { class: "num" }, [String(linha.jogador.total)]),
        el("td", { class: "num" }, [linha.mediaAtual.toFixed(1)]),
        el("td", { class: "num" }, [linha.mediaFinal.toFixed(1)]),
        el("td", { class: "num simulador-tabela__projecao" }, [linha.projecao.toFixed(1)]),
        el("td", { class: "num" }, [badgeDeltaPosicao(linha.deltaPosicao)]),
      ])
    );
  }
  tabela.appendChild(tbody);
  container.replaceChildren(tabela);
}

const SIMULADOR_MIN = 0;
const SIMULADOR_MAX = 13;

function clampMedia(valor) {
  if (Number.isNaN(valor)) return SIMULADOR_MIN;
  return Math.min(SIMULADOR_MAX, Math.max(SIMULADOR_MIN, Math.round(valor * 10) / 10));
}

function cardSimuladorJogador(jogador, indice) {
  const cor = corJogador(indice);
  const valorInicial = simuladorEstado.mediaSimulada.get(jogador.player_id);

  const input = el("input", {
    type: "text",
    inputmode: "decimal",
    value: valorInicial.toFixed(1),
    class: "simulador-card__input",
    style: `color:${cor}`,
  });

  const badgeSimulado = el("span", { class: "simulador-card__badge" }, ["simulado"]);

  const aplicarValor = (novoValor) => {
    const valorFinal = clampMedia(novoValor);
    simuladorEstado.mediaSimulada.set(jogador.player_id, valorFinal);
    input.value = valorFinal.toFixed(1);
    badgeSimulado.classList.toggle("simulador-card__badge--oculto", valorFinal.toFixed(1) === jogador.avg_points.toFixed(1));
    renderTabelaSimulador();
  };

  input.addEventListener("change", () => {
    aplicarValor(parseFloat(input.value.replace(",", ".")));
  });

  const botaoMenos = el(
    "button",
    { type: "button", class: "simulador-card__passo", title: "-0.1" },
    ["−"]
  );
  botaoMenos.addEventListener("click", () => {
    aplicarValor(simuladorEstado.mediaSimulada.get(jogador.player_id) - 0.1);
  });

  const botaoMais = el(
    "button",
    { type: "button", class: "simulador-card__passo", title: "+0.1" },
    ["+"]
  );
  botaoMais.addEventListener("click", () => {
    aplicarValor(simuladorEstado.mediaSimulada.get(jogador.player_id) + 0.1);
  });

  const botaoReset = el(
    "button",
    { type: "button", class: "simulador-card__reset", title: "Restaurar média atual" },
    ["↺"]
  );
  botaoReset.addEventListener("click", () => {
    aplicarValor(jogador.avg_points);
  });

  badgeSimulado.classList.toggle("simulador-card__badge--oculto", valorInicial.toFixed(1) === jogador.avg_points.toFixed(1));

  return el("div", { class: "simulador-card", style: `--cor-jogador:${cor}` }, [
    el("div", { class: "simulador-card__header" }, [
      el("span", { class: "simulador-card__nome-linha" }, [
        el("span", { class: "simulador-card__nome" }, [jogador.name]),
        badgeSimulado,
      ]),
      botaoReset,
    ]),
    el("div", { class: "simulador-card__controle" }, [botaoMenos, input, botaoMais]),
  ]);
}

function renderCardsSimulador() {
  const cardsContainer = document.getElementById("simulador-cards");
  const jogadores = simuladorEstado.standings.players;
  // Nº de colunas calculado para caber exatamente 2 linhas, qualquer que
  // seja o nº de jogadores — os cards encolhem (minmax(0, 1fr)) em vez de
  // criar rolagem horizontal.
  const colunas = Math.max(1, Math.ceil(jogadores.length / 2));
  cardsContainer.style.gridTemplateColumns = `repeat(${colunas}, minmax(0, 1fr))`;
  cardsContainer.replaceChildren(
    ...jogadores.map((jogador, indice) => cardSimuladorJogador(jogador, indice))
  );
}

function resetarTodasSimulacoes() {
  for (const jogador of simuladorEstado.standings.players) {
    simuladorEstado.mediaSimulada.set(jogador.player_id, jogador.avg_points);
  }
  renderCardsSimulador();
  renderTabelaSimulador();
}

function renderSimulador(standings, calendar) {
  const rodadasRestantes = calcularRodadasRestantes(standings, calendar);
  const rodadasJaRodadas = standings.rounds.length;
  const mediaSimulada = new Map(standings.players.map((j) => [j.player_id, j.avg_points]));
  simuladorEstado = { standings, calendar, mediaSimulada, rodadasRestantes, rodadasJaRodadas };

  const status = document.getElementById("simulador-status");
  status.textContent =
    rodadasRestantes > 0
      ? `Simulando as ${rodadasRestantes} corrida(s) que faltam na temporada — ajuste os cards para testar médias.`
      : "Temporada já concluída — não há mais corridas para simular.";

  document.getElementById("simulador-reset-geral").addEventListener("click", resetarTodasSimulacoes);

  renderCardsSimulador();
  renderTabelaSimulador();
}

// ---------- Ranking / Palpites (histórico) ----------

// Matriz posição × corrida: linhas P1–P6 + piloto da rodada + total; colunas
// = corridas; célula = palpite de cada jogador selecionado + badge de pontos.
function posicoesTopN() {
  return Array.from({ length: FORMATO.top_n }, (_, i) => `P${i + 1}`);
}
let histBets = null;
let histStandings = null;
let histSelecionados = [];
let histCores = new Map();

function popularHistJogadores(bets, standings) {
  const box = document.getElementById("hist-jogadores");
  const jogadores = Object.values(bets.players).sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR")
  );
  histCores = new Map(jogadores.map((j, i) => [j.player_id, corJogador(i)]));
  box.replaceChildren(
    ...jogadores.map((j) => {
      const chip = el(
        "button",
        {
          type: "button",
          class: "hist-jogador-chip",
          "data-player": j.player_id,
          "aria-pressed": "false",
          style: `--cor-jogador:${histCores.get(j.player_id)}`,
        },
        [el("span", { class: "hist-jogador-chip__ponto" }), j.name]
      );
      chip.addEventListener("click", () => alternarHistJogador(j.player_id));
      return chip;
    })
  );
  return jogadores;
}

function atualizarHist() {
  sincronizarHistChips();
  renderHistMatriz();
  renderHistPorCorrida();
}

function alternarHistJogador(playerId) {
  const i = histSelecionados.indexOf(playerId);
  if (i >= 0) histSelecionados.splice(i, 1);
  else histSelecionados.push(playerId);
  if (!histSelecionados.length) histSelecionados.push(playerId); // clique não zera
  atualizarHist();
}

// Ordem dos jogadores em `hist-jogadores` como aparece nos chips (alfabética).
function ordemHistChips() {
  return [...document.querySelectorAll("#hist-jogadores .hist-jogador-chip")].map(
    (c) => c.dataset.player
  );
}

function configurarHistAcoes() {
  const box = document.getElementById("hist-jogadores-acoes");
  if (!box) return;
  box.querySelectorAll("button").forEach((botao) => {
    botao.addEventListener("click", () => {
      histSelecionados = botao.dataset.acao === "todos" ? ordemHistChips() : [];
      atualizarHist();
    });
  });
}

function sincronizarHistChips() {
  document.querySelectorAll("#hist-jogadores .hist-jogador-chip").forEach((chip) => {
    chip.setAttribute(
      "aria-pressed",
      histSelecionados.includes(chip.dataset.player) ? "true" : "false"
    );
  });
}

// Badge de pontos no formato curto da matriz (+2 / +1 / 0). Reaproveita as
// cores de `.ponto-badge`; `max` marca o teto (1 no piloto da rodada) para
// pintar de verde quem bate o teto — mesma lógica de `badgePonto`.
function histBadgePonto(pts, max) {
  const nivel = max == null ? pts : pts >= max ? 2 : pts > 0 ? 1 : 0;
  return el("span", { class: `ponto-badge ponto-${nivel}` }, [pts > 0 ? `+${pts}` : "0"]);
}

function histCelula(round, linhaIdx, tipo) {
  const cel = el("div", { class: "hist-cel" });
  for (const playerId of histSelecionados) {
    const jogadorBets = histBets.players[playerId];
    const rodada = jogadorBets ? jogadorBets.rounds[String(round)] : null;
    const standing = histStandings.players.find((p) => p.player_id === playerId);
    const linha = el("div", { class: "hist-cel__linha" });
    if (histSelecionados.length > 1) {
      linha.appendChild(
        el("span", {
          class: "hist-cel__ponto",
          style: `background:${histCores.get(playerId)}`,
        })
      );
    }
    if (tipo === "total") {
      let pontos = null;
      let compensada = false;
      if (rodada) {
        pontos = rodada.total;
      } else if (standing && standing.compensated_rounds.includes(round)) {
        const info = histStandings.rounds.find((r) => r.round === round);
        pontos = info ? info.min_score : null;
        compensada = true;
      }
      if (pontos == null) {
        linha.appendChild(el("span", { class: "hist-cel__vazio" }, ["—"]));
      } else {
        linha.appendChild(
          el(
            "span",
            { class: compensada ? "hist-cel__total hist-cel__total--comp" : "hist-cel__total" },
            [`${pontos} pts`]
          )
        );
      }
    } else if (!rodada) {
      linha.appendChild(el("span", { class: "hist-cel__vazio" }, ["—"]));
    } else if (tipo === "extra") {
      // Rodada com dois pilotos da rodada: um par chip + chute + ponto por piloto.
      for (const chute of chutesBonus(rodada)) {
        linha.appendChild(chipPiloto(chute.driver));
        linha.appendChild(el("span", { class: "hist-cel__chute" }, [`P${chute.guess}`]));
        linha.appendChild(histBadgePonto(chute.points, FORMATO.bonus_points));
      }
    } else {
      const detalhe = rodada.top6_detail[linhaIdx];
      linha.appendChild(chipPiloto(detalhe.guess));
      linha.appendChild(histBadgePonto(detalhe.points));
    }
    cel.appendChild(linha);
  }
  return el("td", {}, [cel]);
}

// Colunas da matriz. Numa temporada finalizada mostramos TODAS as corridas do
// calendário — inclusive as sem palpite registrado, marcadas "(sem registro)"
// e com "—" em todas as células — para a leitura ser da temporada inteira.
function rodadasMatriz() {
  const consolidadas = histStandings.rounds.slice().sort((a, b) => a.round - b.round);
  if (!MODO_HISTORICO || !calendarGlobal) {
    return consolidadas.map((r) => ({ round: r.round, race: r.race, semRegistro: false }));
  }
  const porRound = new Map(consolidadas.map((r) => [r.round, r]));
  return calendarGlobal.races
    .slice()
    .sort((a, b) => a.round - b.round)
    .map((r) =>
      porRound.has(r.round)
        ? { round: r.round, race: porRound.get(r.round).race, semRegistro: false }
        : { round: r.round, race: r.race, semRegistro: true }
    );
}

function renderHistMatriz() {
  const alvo = document.getElementById("hist-matriz");
  if (!histSelecionados.length) {
    alvo.replaceChildren(
      el("tbody", {}, [
        el("tr", {}, [
          el("td", { class: "hist-matriz__vazio-aviso" }, [
            "Selecione ao menos um jogador para ver os palpites.",
          ]),
        ]),
      ])
    );
    return;
  }
  const rodadas = rodadasMatriz();
  const thead = el("thead", {}, [
    el("tr", {}, [
      el("th", { class: "hist-matriz__pos" }, [""]),
      ...rodadas.map((r) =>
        el("th", { class: r.semRegistro ? "hist-matriz__sem-registro" : "" }, [
          el("span", { class: "hist-matriz__rlabel" }, [`R${r.round}`]),
          el("span", { class: "hist-matriz__rcorrida" }, [r.race]),
          r.semRegistro ? el("span", { class: "hist-matriz__rnota" }, ["(sem registro)"]) : null,
        ])
      ),
    ]),
  ]);
  const tbody = el("tbody");
  posicoesTopN().forEach((pos, idx) => {
    tbody.appendChild(
      el("tr", {}, [
        el("th", { class: "hist-matriz__pos" }, [pos]),
        ...rodadas.map((r) => histCelula(r.round, idx, "top6")),
      ])
    );
  });
  if (FORMATO.bonus) {
    tbody.appendChild(
      el("tr", { class: "hist-matriz__linha-extra" }, [
        el("th", { class: "hist-matriz__pos" }, ["Piloto"]),
        ...rodadas.map((r) => histCelula(r.round, null, "extra")),
      ])
    );
  }
  tbody.appendChild(
    el("tr", { class: "hist-matriz__linha-total" }, [
      el("th", { class: "hist-matriz__pos" }, ["Total"]),
      ...rodadas.map((r) => histCelula(r.round, null, "total")),
    ])
  );
  document.getElementById("hist-matriz").replaceChildren(thead, tbody);
}

function renderHistPorCorrida() {
  const primeiro = histSelecionados[0];
  const nota0 = document.getElementById("hist-porcorrida__nota");
  if (!primeiro) {
    document.getElementById("palpites-container").replaceChildren();
    if (nota0) nota0.textContent = "";
    return;
  }
  renderPalpitesJogador(primeiro, histBets, histStandings);
  const nota = document.getElementById("hist-porcorrida__nota");
  if (nota) {
    nota.textContent =
      histSelecionados.length > 1
        ? `Mostrando ${histBets.players[primeiro].name} (primeiro jogador selecionado).`
        : "";
  }
}

function cardTop6(rodada) {
  const tabela = el("table", { class: "top6-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Pos"]),
        el("th", {}, ["Palpite"]),
        el("th", {}, ["Real"]),
        el("th", {}, ["Pts"]),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  for (const linha of rodada.top6_detail) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", { class: "pos-col" }, [`P${linha.pos}`]),
        el("td", {}, [chipPiloto(linha.guess)]),
        el("td", {}, [chipPiloto(linha.real)]),
        el("td", {}, [badgePonto(linha.points)]),
      ])
    );
  }
  tabela.appendChild(tbody);
  return tabela;
}

function linhaBonus(rodada) {
  const chutes = chutesBonus(rodada);
  const linhas = chutes.map((chute, i) =>
    el("div", { class: "bonus-linha" }, [
      el("span", { class: "bonus-linha__label" }, [
        chutes.length > 1 ? `Piloto da rodada ${i + 1}:` : "Piloto da rodada:",
      ]),
      chipPiloto(chute.driver),
      el("span", { class: "bonus-linha__label" }, [
        `· chute P${chute.guess} · real ${chute.real_pos ? `P${chute.real_pos}` : "–"} ·`,
      ]),
      badgePonto(chute.points, FORMATO.bonus_points),
    ])
  );
  if (chutes.length < 2) return linhas[0];
  return el("div", { class: "bonus-linhas" }, [
    el("span", { class: "selo-pilotos-rodada" }, [`⭐ ${chutes.length} pilotos da rodada`]),
    ...linhas,
  ]);
}

function cardRodada(rodada, data) {
  return el("div", { class: "rodada-card" }, [
    el("div", { class: "rodada-card__header" }, [
      el("div", {}, [
        el("span", { class: "rodada-card__titulo" }, [`R${rodada.round} · ${rodada.race}`]),
        el("span", { class: "rodada-card__data" }, [data || ""]),
      ]),
      el("div", { class: "rodada-card__total" }, [`${rodada.total} pts`]),
    ]),
    el("div", { class: "rodada-card__body" }, FORMATO.bonus ? [cardTop6(rodada), linhaBonus(rodada)] : [cardTop6(rodada)]),
  ]);
}

function cardSemPalpite(roundInfo, compensacao) {
  return el("div", { class: "rodada-card rodada-card--sem-palpite" }, [
    el("div", { class: "rodada-card__header" }, [
      el("div", {}, [
        el("span", { class: "rodada-card__titulo" }, [`R${roundInfo.round} · ${roundInfo.race}`]),
        el("span", { class: "rodada-card__data" }, [roundInfo.date || ""]),
      ]),
      el("div", { class: "rodada-card__total" }, [`${compensacao} pts`]),
    ]),
    el("div", { class: "rodada-card__body" }, [
      "Não apostou nesta rodada — recebeu pontuação de compensação.",
    ]),
  ]);
}

function renderPalpitesJogador(playerId, bets, standings) {
  const container = document.getElementById("palpites-container");
  const jogadorBets = bets.players[playerId];
  const jogadorStanding = standings.players.find((p) => p.player_id === playerId);

  const roundsPorNumero = new Map(standings.rounds.map((r) => [r.round, r]));
  const compensadas = new Set(jogadorStanding ? jogadorStanding.compensated_rounds : []);

  const todasRodadas = standings.rounds.map((r) => r.round).sort((a, b) => a - b);

  const cards = todasRodadas.map((numRodada) => {
    if (jogadorBets.rounds[numRodada]) {
      const info = roundsPorNumero.get(numRodada);
      return cardRodada(jogadorBets.rounds[numRodada], info ? info.date : "");
    }
    if (compensadas.has(numRodada)) {
      const info = roundsPorNumero.get(numRodada);
      return cardSemPalpite(info, info.min_score);
    }
    return null;
  }).filter(Boolean);

  container.replaceChildren(...cards);
}

// ---------- Temporada (gráficos acumulado e por corrida) ----------

let graficoTemporadaAcumulado = null;
let graficoTemporadaPorRodada = null;
let standingsParaTemporada = null;
// Estado do toggle "Pontos"/"Posição" do gráfico acumulado (só front-end).
let modoGraficoAcumulado = "posicao";
// Séries auxiliares usadas pelos tooltips e pelo modo "Posição".
let dadosTemporada = null;
// Índices dos jogadores desligados nos cards de filtro de cada gráfico:
// "acumulado" (Ranking/Corridas) e "rodada" (Ranking/Palpites). Independentes.
const temporadaDesligados = { acumulado: new Set(), rodada: new Set() };

// Traço vertical que acompanha o mouse, deixando claro qual rodada está sendo lida.
const pluginLinhaRodada = {
  id: "linhaRodada",
  afterDatasetsDraw(chart) {
    const ativos = chart.tooltip && chart.tooltip.getActiveElements ? chart.tooltip.getActiveElements() : [];
    if (!ativos.length) return;
    const x = ativos[0].element.x;
    const { top, bottom } = chart.chartArea;
    const ctx = chart.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = corCss("--texto-fraco");
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  },
};

function construirSerieJogador(jogador, rounds, cor) {
  const compensadas = new Set(jogador.compensated_rounds);
  const porRodada = [];
  const acumulado = [];
  const pointStyle = [];
  const pointRadius = [];
  const pointBackgroundColor = [];
  const compensadoPorIndice = [];
  // O acumulado (e a posição no ranking) parte do saldo de corridas anteriores
  // às que têm palpite (2021), para bater com o `total` do standings.
  let soma = jogador.carry_points || 0;

  for (const rodada of rounds) {
    const numero = rodada.round;
    let valor; // pontos da rodada (por-rodada); null = não apostou aquela corrida
    if (compensadas.has(numero)) {
      valor = rodada.min_score;
      pointStyle.push("triangle");
      pointRadius.push(6);
      pointBackgroundColor.push("#fff");
      compensadoPorIndice.push(true);
    } else {
      const p = jogador.per_round[numero];
      valor = p ?? null;
      pointStyle.push("circle");
      // Sem palpite e sem compensação: a linha acumulada segue reta (o total
      // não muda), sem marcador — o jogador NÃO some do ranking daquela rodada.
      pointRadius.push(p == null ? 0 : 4);
      pointBackgroundColor.push(cor);
      compensadoPorIndice.push(false);
    }
    porRodada.push(valor);
    soma += valor ?? 0;
    acumulado.push(soma);
  }

  const base = {
    label: jogador.name,
    playerId: jogador.player_id,
    borderColor: cor,
    backgroundColor: cor,
    pointStyle,
    pointRadius,
    pointBackgroundColor,
    pointBorderColor: cor,
    pointBorderWidth: 2,
    borderWidth: 2,
    tension: 0.15,
    spanGaps: false,
    segment: {
      borderDash: (ctx) => (compensadoPorIndice[ctx.p1DataIndex] ? [6, 4] : undefined),
    },
  };

  return {
    datasetAcumulado: { ...base, data: acumulado },
    datasetPorRodada: { ...base, data: porRodada },
  };
}

// Posição de cada jogador em cada rodada, calculada sobre TODOS os jogadores
// (independe de quais linhas estão ligadas nos cards). Mesmo critério de
// desempate do resto do site: pontos desc, depois player_id asc.
function calcularPosicoesPorRodada(datasets, totalRodadas) {
  const posicoes = new Map(datasets.map((d) => [d.playerId, []]));

  for (let i = 0; i < totalRodadas; i++) {
    datasets
      .map((d) => ({ playerId: d.playerId, valor: d.data[i] }))
      .filter((e) => e.valor != null)
      .sort((a, b) => b.valor - a.valor || a.playerId.localeCompare(b.playerId))
      .forEach((e, indice) => posicoes.get(e.playerId).push(indice + 1));
    for (const d of datasets) {
      if (d.data[i] == null) posicoes.get(d.playerId).push(null);
    }
  }
  return posicoes;
}

function construirDadosTemporada(standings) {
  const rounds = standings.rounds.slice().sort((a, b) => a.round - b.round);
  const datasetsAcumulado = [];
  const datasetsPorRodada = [];

  standings.players.forEach((jogador, indice) => {
    const cor = corJogador(indice);
    const { datasetAcumulado, datasetPorRodada } = construirSerieJogador(jogador, rounds, cor);
    datasetsAcumulado.push(datasetAcumulado);
    datasetsPorRodada.push(datasetPorRodada);
  });

  // Posição no ranking da temporada (pelo acumulado) e ordem de pontos dentro
  // de cada corrida (pelo por-rodada) — as duas alimentam os tooltips.
  const posicoesRanking = calcularPosicoesPorRodada(datasetsAcumulado, rounds.length);
  const posicoesNaRodada = calcularPosicoesPorRodada(datasetsPorRodada, rounds.length);

  // Cópias das séries de pontos: os arrays dentro dos datasets pertencem ao
  // Chart.js e são trocados pelo toggle Pontos/Posição — os tooltips precisam
  // dos pontos originais mesmo quando o eixo Y está mostrando posição.
  const pontosAcumulados = new Map(datasetsAcumulado.map((d) => [d.playerId, d.data.slice()]));
  const pontosPorRodada = new Map(datasetsPorRodada.map((d) => [d.playerId, d.data.slice()]));

  return {
    labels: rounds.map((r) => r.race),
    rounds,
    datasetsAcumulado,
    datasetsPorRodada,
    pontosAcumulados,
    pontosPorRodada,
    posicoesRanking,
    posicoesNaRodada,
  };
}

function formatarDeltaPosicao(posicao, anterior) {
  if (posicao == null || anterior == null) return "";
  const diferenca = anterior - posicao;
  if (diferenca > 0) return `  ▲${diferenca}`;
  if (diferenca < 0) return `  ▼${-diferenca}`;
  return "  =";
}

// Eixo Y do modo "Posição": 1º no topo, um tique por posição.
// O limite vai meio tique além das pontas (0.5 / n+0.5) para a linha do 1º e a
// do último não colarem na borda do gráfico; `afterBuildTicks` garante que
// mesmo assim só apareçam tiques em posições inteiras.
function escalaPosicao(corTexto, corGrade, totalJogadores) {
  return {
    reverse: true,
    min: 0.5,
    max: totalJogadores + 0.5,
    afterBuildTicks: (eixo) => {
      eixo.ticks = Array.from({ length: totalJogadores }, (_, i) => ({ value: i + 1 }));
    },
    ticks: { color: corTexto, stepSize: 1, precision: 0 },
    grid: { color: corGrade },
    title: { display: true, text: "Posição no ranking", color: corTexto },
  };
}

function escalaPontos(corTexto, corGrade, tituloEixoY) {
  return {
    beginAtZero: true,
    ticks: { color: corTexto },
    grid: { color: corGrade },
    title: { display: true, text: tituloEixoY, color: corTexto },
  };
}

// `tipo`: "acumulado" (posição no ranking da temporada, com Δ entre rodadas) ou
// "rodada" (ordem de pontos dentro daquela corrida).
function criarGraficoTemporada(canvasId, labels, datasets, standings, tituloEixoY, tipo) {
  const corTexto = corCss("--texto-fraco");
  const corGrade = corCss("--borda");
  const ctx = document.getElementById(canvasId).getContext("2d");
  const posicoesDe = (playerId) =>
    (tipo === "acumulado" ? dadosTemporada.posicoesRanking : dadosTemporada.posicoesNaRodada).get(playerId) || [];

  return new Chart(ctx, {
    type: "line",
    plugins: [pluginLinhaRodada],
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      // "index" = passar o mouse em qualquer altura da faixa da rodada mostra
      // todos os jogadores de uma vez, para comparar rodada a rodada.
      interaction: { mode: "index", intersect: false, axis: "x" },
      plugins: {
        legend: { display: false },
        tooltip: {
          usePointStyle: true,
          bodyFont: { size: 11 },
          padding: 10,
          // Sempre na ordem do ranking (ou dos pontos da corrida), não na ordem
          // dos datasets.
          itemSort(a, b) {
            const pa = posicoesDe(a.dataset.playerId)[a.dataIndex] ?? Infinity;
            const pb = posicoesDe(b.dataset.playerId)[b.dataIndex] ?? Infinity;
            return pa - pb;
          },
          callbacks: {
            title(itens) {
              if (!itens.length) return "";
              const rodada = dadosTemporada.rounds[itens[0].dataIndex];
              return `R${rodada.round} · ${rodada.race}`;
            },
            label(item) {
              const rodada = dadosTemporada.rounds[item.dataIndex];
              const playerId = item.dataset.playerId;
              const jogador = standings.players.find((p) => p.player_id === playerId);
              const compensou = jogador && jogador.compensated_rounds.includes(rodada.round);
              const posicoes = posicoesDe(playerId);
              const posicao = posicoes[item.dataIndex];
              // Em "acumulado" o valor exibido é sempre os pontos acumulados,
              // mesmo quando o eixo Y está mostrando posição.
              const serie = (
                tipo === "acumulado" ? dadosTemporada.pontosAcumulados : dadosTemporada.pontosPorRodada
              ).get(playerId);
              const pontos = serie ? serie[item.dataIndex] : null;
              const delta = tipo === "acumulado" ? formatarDeltaPosicao(posicao, posicoes[item.dataIndex - 1]) : "";
              const prefixo = posicao == null ? "" : `${posicao}º  `;
              return `${prefixo}${item.dataset.label} — ${pontos ?? "-"} pts${delta}${compensou ? "  (mínima)" : ""}`;
            },
          },
        },
      },
      scales: {
        x: { ticks: { color: corTexto }, grid: { color: corGrade } },
        y: escalaPontos(corTexto, corGrade, tituloEixoY),
      },
    },
  });
}

// Alterna o eixo Y do gráfico acumulado entre pontos e posição no ranking.
// Troca só o `.data` de cada dataset (preserva o `hidden` dos cards de jogador).
function aplicarModoAcumulado(modo) {
  modoGraficoAcumulado = modo;
  renderMatrizTemporada();
  const chart = graficoTemporadaAcumulado;
  if (!chart || !dadosTemporada) return;

  const posicao = modo === "posicao";
  const origem = posicao ? dadosTemporada.posicoesRanking : dadosTemporada.pontosAcumulados;
  chart.data.datasets.forEach((dataset) => {
    dataset.data = (origem.get(dataset.playerId) || []).slice();
  });
  const corTexto = corCss("--texto-fraco");
  const corGrade = corCss("--borda");
  chart.options.scales.y = posicao
    ? escalaPosicao(corTexto, corGrade, Math.max(dadosTemporada.datasetsAcumulado.length, 2))
    : escalaPontos(corTexto, corGrade, "Pontos acumulados");
  chart.update();

  const titulo = document.getElementById("temporada-titulo-acumulado");
  if (titulo) titulo.textContent = posicao ? "Posição no ranking" : "Pontuação acumulada";
  document.querySelectorAll("#temporada-modo-acumulado .temporada-modo__btn").forEach((botao) => {
    const ativo = botao.dataset.modo === modo;
    botao.classList.toggle("temporada-modo__btn--ativo", ativo);
    botao.setAttribute("aria-pressed", ativo ? "true" : "false");
  });
}

function configurarModoAcumulado() {
  document.querySelectorAll("#temporada-modo-acumulado .temporada-modo__btn").forEach((botao) => {
    botao.addEventListener("click", () => aplicarModoAcumulado(botao.dataset.modo));
  });
}

// Monta as séries e os cards de jogador. Os gráficos em si são criados à parte,
// cada um quando a sua sub-aba fica visível (garantirGraficosTemporada).
function renderTemporada(standings) {
  dadosTemporada = construirDadosTemporada(standings);
  renderCardsFiltroTemporada("temporada-cards", "acumulado", () => graficoTemporadaAcumulado);
  renderCardsFiltroTemporada("temporada-cards-rodada", "rodada", () => graficoTemporadaPorRodada);
  renderMatrizTemporada();
}

// Cards de jogador que ligam/desligam as linhas de um dos gráficos da Temporada.
function renderCardsFiltroTemporada(containerId, chave, obterGrafico) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const desligados = temporadaDesligados[chave];
  container.replaceChildren(
    ...dadosTemporada.datasetsAcumulado.map((dataset, indice) => {
      const card = el(
        "button",
        { class: "jogador-card", type: "button", style: `--cor-jogador:${dataset.borderColor}` },
        [el("span", { class: "jogador-card__bolinha" }), dataset.label]
      );
      card.classList.toggle("jogador-card--desligado", desligados.has(indice));
      card.addEventListener("click", () => {
        const desligado = card.classList.toggle("jogador-card--desligado");
        if (desligado) desligados.add(indice);
        else desligados.delete(indice);
        const grafico = obterGrafico();
        if (!grafico) return;
        grafico.data.datasets[indice].hidden = desligado;
        grafico.update();
      });
      return card;
    })
  );
}

// Matriz de Ranking/Corridas: uma linha por jogador (ordem do ranking atual),
// uma coluna por rodada. Segue o switch Posição/Pontos do gráfico acumulado:
// posição no ranking depois da rodada (com ▲▼ em relação à anterior) ou pontos
// acumulados até ela.
function renderMatrizTemporada() {
  const container = document.getElementById("temporada-matriz-container");
  if (!container || !dadosTemporada) return;
  const { rounds, datasetsAcumulado, posicoesRanking, pontosAcumulados } = dadosTemporada;
  const posicao = modoGraficoAcumulado === "posicao";

  const tabela = el("table", { class: "corridas-tabela temporada-matriz" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Jogador"]),
        ...rounds.map((r) =>
          el("th", { class: "num" }, [
            el("span", { class: "corridas-tabela__rodada" }, [`R${r.round}`]),
            el("span", { class: "corridas-tabela__corrida" }, [r.race]),
          ])
        ),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  for (const dataset of datasetsAcumulado) {
    const posicoes = posicoesRanking.get(dataset.playerId) || [];
    const pontos = pontosAcumulados.get(dataset.playerId) || [];
    const celulas = rounds.map((_, i) => {
      if (!posicao) {
        return el("td", { class: "num" }, [pontos[i] == null ? "–" : String(pontos[i])]);
      }
      const atual = posicoes[i];
      if (atual == null) return el("td", { class: "num" }, ["–"]);
      const anterior = i > 0 ? posicoes[i - 1] : null;
      const dif = anterior == null ? 0 : anterior - atual;
      return el("td", { class: "num" }, [
        `${atual}º`,
        dif
          ? el("span", { class: `temporada-matriz__delta temporada-matriz__delta--${dif > 0 ? "sobe" : "desce"}` }, [
              dif > 0 ? `▲${dif}` : `▼${-dif}`,
            ])
          : null,
      ]);
    });
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [
          linkJogador(dataset.playerId, [
            el("span", { class: "temporada-matriz__jogador" }, [
              el("span", { class: "jogador-card__bolinha", style: `--cor-jogador:${dataset.borderColor}` }),
              dataset.label,
            ]),
          ]),
        ]),
        ...celulas,
      ])
    );
  }
  tabela.appendChild(tbody);
  container.replaceChildren(
    el("h3", { class: "temporada-grafico-titulo" }, [posicao ? "Posição após cada corrida" : "Pontos acumulados após cada corrida"]),
    el("div", { class: "temporada-matriz-wrap" }, [tabela])
  );
}

function aplicarDesligadosTemporada(grafico, chave) {
  grafico.data.datasets.forEach((dataset, indice) => {
    dataset.hidden = temporadaDesligados[chave].has(indice);
  });
  grafico.update();
}

// ---------- Preferência piloto ----------

// Usado pelos filtros com opção "Todos" (Preferência piloto e Rendimento).
function popularSelectComTodos(selectId, bets) {
  const select = document.getElementById(selectId);
  const jogadores = Object.values(bets.players).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  select.replaceChildren(
    el("option", { value: "todos" }, ["Todos"]),
    ...jogadores.map((j) => el("option", { value: j.player_id }, [j.name]))
  );
}

function coletarPalpitesTop6(bets, playerId) {
  const jogadoresAlvo = playerId === "todos" ? Object.values(bets.players) : [bets.players[playerId]].filter(Boolean);
  const porPiloto = new Map(); // codigo -> { soma, count }

  for (const jogador of jogadoresAlvo) {
    for (const rodada of Object.values(jogador.rounds)) {
      rodada.top6.forEach((codigo, indice) => {
        const posicao = indice + 1;
        const registro = porPiloto.get(codigo) || { soma: 0, count: 0 };
        registro.soma += posicao;
        registro.count += 1;
        porPiloto.set(codigo, registro);
      });
    }
  }
  return porPiloto;
}

function calcularPosicaoMediaReal(results) {
  const porPiloto = new Map(); // codigo -> { soma, count }
  for (const rodada of Object.values(results.rounds)) {
    (rodada.order || []).forEach((codigo, indice) => {
      const posicao = indice + 1;
      const registro = porPiloto.get(codigo) || { soma: 0, count: 0 };
      registro.soma += posicao;
      registro.count += 1;
      porPiloto.set(codigo, registro);
    });
  }
  const medias = new Map();
  for (const [codigo, { soma, count }] of porPiloto) {
    medias.set(codigo, soma / count);
  }
  return medias;
}

function badgeDistanciaReal(media, mediaReal) {
  const diferenca = media - mediaReal;
  const seta = diferenca >= 0 ? "▲" : "▼";
  return el("span", { class: "distancia-badge" }, [seta, ` ${Math.abs(diferenca).toFixed(2)}`]);
}

function renderPreferenciaPiloto(playerId, bets, results) {
  const container = document.getElementById("preferencia-container");
  const universo = coletarPalpitesTop6(bets, "todos");
  const porPiloto = playerId === "todos" ? universo : coletarPalpitesTop6(bets, playerId);
  const posicaoMediaReal = calcularPosicaoMediaReal(results);

  const linhas = [...universo.keys()]
    .map((codigo) => {
      const registro = porPiloto.get(codigo);
      return {
        codigo,
        media: registro ? registro.soma / registro.count : null,
        count: registro ? registro.count : 0,
        mediaReal: posicaoMediaReal.get(codigo) ?? null,
      };
    })
    .sort((a, b) => {
      if (a.media !== null && b.media !== null) return a.media - b.media || a.codigo.localeCompare(b.codigo);
      if (a.media !== null) return -1;
      if (b.media !== null) return 1;
      const realA = a.mediaReal ?? Infinity;
      const realB = b.mediaReal ?? Infinity;
      return realA - realB || a.codigo.localeCompare(b.codigo);
    });

  if (!linhas.length) {
    container.replaceChildren(el("p", { class: "status" }, ["Sem palpites de top6 registrados."]));
    return;
  }

  const tabela = el("table", { class: "preferencia-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Piloto"]),
        el("th", { class: "num" }, ["Posição Média REAL"]),
        el("th", { class: "num" }, ["Posição média palpite"]),
        el("th", { class: "num" }, ["Vezes apostado"]),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  for (const linha of linhas) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [chipPilotoLink(linha.codigo)]),
        el("td", { class: "num" }, [linha.mediaReal === null ? "-" : linha.mediaReal.toFixed(2)]),
        el(
          "td",
          { class: "num" },
          linha.media === null
            ? ["-"]
            : [
                `${linha.media.toFixed(2)} `,
                ...(linha.mediaReal === null ? [] : [badgeDistanciaReal(linha.media, linha.mediaReal)]),
              ]
        ),
        el("td", { class: "num" }, [String(linha.count)]),
      ])
    );
  }
  tabela.appendChild(tbody);
  container.replaceChildren(tabela);
}

// ---------- Rendimento (top6) — por piloto ou por jogador ----------

let graficoRendimento = null;
let graficoRendimentoPorJogador = null;
let rendimentoEstado = null; // { bets, ids, linhas }
let rendimentoPorJogadorEstado = null; // { bets, codigos, linhas }

let rendimentoModo = "piloto"; // "piloto" | "jogador"
let rendimentoBets = null;
let rendimentoJogadores = []; // lista ordenada por nome (cor estável por índice)
let rendimentoPilotos = []; // códigos de piloto já apostados (ordem alfabética)
let rendimentoSelJogadores = new Set(); // filtro do modo "por piloto"
let rendimentoSelPilotos = new Set(); // filtro do modo "por jogador"

// Ordem estável dos jogadores (por nome), usada para a cor fixa de cada um.
function ordemJogadores(bets) {
  return Object.values(bets.players).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function nomeJogadorBets(bets, playerId) {
  const jogador = bets.players[playerId];
  return jogador ? jogador.name : playerId;
}

function corRendimentoJogador(playerId) {
  const indice = rendimentoJogadores.findIndex((j) => j.player_id === playerId);
  return corJogador(indice < 0 ? 0 : indice);
}

// Cada filtro devolve "todos" (tudo marcado), [] (nada) ou a lista marcada.
function rendimentoIdsJogadoresAtivos() {
  if (rendimentoSelJogadores.size === 0) return [];
  if (rendimentoSelJogadores.size === rendimentoJogadores.length) return "todos";
  return rendimentoJogadores.map((j) => j.player_id).filter((id) => rendimentoSelJogadores.has(id));
}

function rendimentoCodigosAtivos() {
  if (rendimentoSelPilotos.size === 0) return [];
  if (rendimentoSelPilotos.size === rendimentoPilotos.length) return "todos";
  return rendimentoPilotos.filter((c) => rendimentoSelPilotos.has(c));
}

function rendimentoRotuloSelecao(ids) {
  if (ids === "todos") return "todos os jogadores";
  if (ids.length === 1) return nomeJogadorBets(rendimentoBets, ids[0]);
  return `${ids.length} jogadores selecionados`;
}

function rendimentoRotuloPilotos(codigos) {
  if (codigos === "todos") return "todos os pilotos";
  if (codigos.length <= 3) return codigos.join(", ");
  return `${codigos.length} pilotos selecionados`;
}

// Quanto cada piloto rende para quem aposta nele: percorre os palpites de top6
// e soma os pontos que cada piloto escolhido gerou (2 pt posição exata, 1 pt
// dentro do top6 real, 0 fora). O piloto da rodada (bônus) fica de fora — ele é
// definido pela rodada, ninguém "aposta nele" por escolha própria.
function coletarRendimento(bets, ids) {
  const jogadores =
    ids === "todos" ? Object.values(bets.players) : ids.map((id) => bets.players[id]).filter(Boolean);
  const porPiloto = new Map(); // codigo -> { apostas, pontos, exatas, dentro, fora }

  for (const jogador of jogadores) {
    for (const rodada of Object.values(jogador.rounds)) {
      for (const detalhe of rodada.top6_detail || []) {
        const registro =
          porPiloto.get(detalhe.guess) || { apostas: 0, pontos: 0, exatas: 0, dentro: 0, fora: 0 };
        registro.apostas += 1;
        registro.pontos += detalhe.points;
        if (detalhe.points >= 2) registro.exatas += 1;
        else if (detalhe.points === 1) registro.dentro += 1;
        else registro.fora += 1;
        porPiloto.set(detalhe.guess, registro);
      }
    }
  }
  return porPiloto;
}

// Modo "por piloto": um piloto por linha, com o rendimento dos jogadores
// selecionados e a média geral (todos os jogadores) ao lado para comparar.
function construirLinhasRendimento(bets, ids) {
  const geral = coletarRendimento(bets, "todos");
  const doFiltro = coletarRendimento(bets, ids);

  return [...doFiltro.entries()]
    .map(([codigo, registro]) => {
      const registroGeral = geral.get(codigo);
      return {
        codigo,
        ...registro,
        media: registro.pontos / registro.apostas,
        apostasGeral: registroGeral ? registroGeral.apostas : 0,
        mediaGeral: registroGeral ? registroGeral.pontos / registroGeral.apostas : null,
      };
    })
    .sort((a, b) => b.media - a.media || b.apostas - a.apostas || a.codigo.localeCompare(b.codigo));
}

// Rendimento de cada jogador no top6, considerando só os pilotos em `codigos`
// ("todos" = qualquer piloto).
function coletarRendimentoPorJogador(bets, codigos) {
  const porJogador = new Map(); // playerId -> { apostas, pontos, exatas, dentro, fora }
  for (const jogador of Object.values(bets.players)) {
    for (const rodada of Object.values(jogador.rounds)) {
      for (const detalhe of rodada.top6_detail || []) {
        if (codigos !== "todos" && !codigos.includes(detalhe.guess)) continue;
        const registro =
          porJogador.get(jogador.player_id) || { apostas: 0, pontos: 0, exatas: 0, dentro: 0, fora: 0 };
        registro.apostas += 1;
        registro.pontos += detalhe.points;
        if (detalhe.points >= 2) registro.exatas += 1;
        else if (detalhe.points === 1) registro.dentro += 1;
        else registro.fora += 1;
        porJogador.set(jogador.player_id, registro);
      }
    }
  }
  return porJogador;
}

// Modo "por jogador": TODOS os jogadores aparecem; o filtro escolhe quais
// pilotos entram na conta. `mediaGeral` = rendimento do jogador somando todos os
// pilotos (base de comparação quando há filtro de piloto ativo).
function construirLinhasRendimentoPorJogador(bets, codigos) {
  const doFiltro = coletarRendimentoPorJogador(bets, codigos);
  const geral = coletarRendimentoPorJogador(bets, "todos");
  const vazio = { apostas: 0, pontos: 0, exatas: 0, dentro: 0, fora: 0 };

  return rendimentoJogadores
    .map((j) => {
      const registro = doFiltro.get(j.player_id) || vazio;
      const registroGeral = geral.get(j.player_id);
      return {
        playerId: j.player_id,
        ...registro,
        media: registro.apostas ? registro.pontos / registro.apostas : 0,
        mediaGeral: registroGeral && registroGeral.apostas ? registroGeral.pontos / registroGeral.apostas : null,
      };
    })
    .sort(
      (a, b) =>
        (a.apostas === 0) - (b.apostas === 0) ||
        b.media - a.media ||
        nomeJogadorBets(bets, a.playerId).localeCompare(nomeJogadorBets(bets, b.playerId), "pt-BR")
    );
}

// Sinaliza rendimento acima (▲) ou abaixo (▼) da média de comparação.
function badgeRendimentoGeral(media, mediaGeral) {
  const diferenca = media - mediaGeral;
  const seta = diferenca >= 0 ? "▲" : "▼";
  return el("span", { class: "distancia-badge" }, [seta, ` ${Math.abs(diferenca).toFixed(2)}`]);
}

// ----- Modo "por piloto" -----

function renderGraficoRendimento(linhas, ids, bets) {
  const canvas = document.getElementById("rendimento-grafico");
  const comparando = ids !== "todos";
  canvas.parentElement.style.height = `${Math.max(200, linhas.length * (comparando ? 34 : 26) + 56)}px`;

  const corTexto = corCss("--texto-fraco");
  const corGrade = corCss("--borda");
  const datasets = [
    {
      label: comparando ? rendimentoRotuloSelecao(ids) : "Todos os jogadores",
      data: linhas.map((linha) => linha.media),
      backgroundColor: linhas.map((linha) => corPiloto(linha.codigo)),
      borderWidth: 0,
    },
  ];
  if (comparando) {
    datasets.push({
      label: "Média geral (todos)",
      data: linhas.map((linha) => linha.mediaGeral),
      backgroundColor: corGrade,
      borderWidth: 0,
    });
  }

  if (graficoRendimento) graficoRendimento.destroy();
  graficoRendimento = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: { labels: linhas.map((linha) => linha.codigo), datasets },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          display: comparando,
          labels: { color: corTexto, boxWidth: 12, boxHeight: 8, font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label(item) {
              const linha = linhas[item.dataIndex];
              const geral = item.datasetIndex === 1;
              const media = geral ? linha.mediaGeral : linha.media;
              const apostas = geral ? linha.apostasGeral : linha.apostas;
              return `${item.dataset.label}: ${media.toFixed(2)} pts/aposta (${apostas} apostas)`;
            },
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 2,
          ticks: { color: corTexto, stepSize: 0.5 },
          grid: { color: corGrade },
          title: { display: true, text: "Pontos por aposta (máx. 2)", color: corTexto },
        },
        y: { ticks: { color: corTexto, font: { size: 11 } }, grid: { display: false } },
      },
    },
  });
}

function renderTabelaRendimento(linhas, comparando) {
  const container = document.getElementById("rendimento-container");
  const cabecalho = [
    el("th", { class: "num" }, ["#"]),
    el("th", {}, ["Piloto"]),
    el("th", { class: "num" }, ["Pts/aposta"]),
    comparando ? el("th", { class: "num" }, ["Média geral"]) : null,
    el("th", { class: "num" }, ["Pontos"]),
    el("th", { class: "num" }, ["Apostas"]),
    el("th", { class: "num" }, ["2 pt"]),
    el("th", { class: "num" }, ["1 pt"]),
    el("th", { class: "num" }, ["0 pt"]),
  ].filter(Boolean);

  const tabela = el("table", { class: "rendimento-tabela" }, [el("thead", {}, [el("tr", {}, cabecalho)])]);
  const tbody = el("tbody");
  linhas.forEach((linha, indice) => {
    tbody.appendChild(
      el(
        "tr",
        {},
        [
          el("td", { class: "num rendimento-pos" }, [String(indice + 1)]),
          el("td", {}, [chipPilotoLink(linha.codigo)]),
          el("td", { class: "num rendimento-media" }, [
            `${linha.media.toFixed(2)} `,
            ...(comparando && linha.mediaGeral !== null ? [badgeRendimentoGeral(linha.media, linha.mediaGeral)] : []),
          ]),
          comparando ? el("td", { class: "num" }, [linha.mediaGeral === null ? "-" : linha.mediaGeral.toFixed(2)]) : null,
          el("td", { class: "num" }, [String(linha.pontos)]),
          el("td", { class: "num" }, [String(linha.apostas)]),
          el("td", { class: "num" }, [String(linha.exatas)]),
          el("td", { class: "num" }, [String(linha.dentro)]),
          el("td", { class: "num" }, [String(linha.fora)]),
        ].filter(Boolean)
      )
    );
  });
  tabela.appendChild(tbody);
  container.replaceChildren(el("div", { class: "rendimento-tabela-wrap" }, [tabela]));
}

function renderRendimento(ids, bets) {
  const titulo = document.getElementById("rendimento-titulo");
  const container = document.getElementById("rendimento-container");

  if (Array.isArray(ids) && !ids.length) {
    rendimentoEstado = { bets, ids, linhas: [] };
    titulo.textContent = "Pontos que cada piloto rende por aposta";
    container.replaceChildren(el("p", { class: "status" }, ["Selecione ao menos um jogador."]));
    if (graficoRendimento) {
      graficoRendimento.destroy();
      graficoRendimento = null;
    }
    return;
  }

  const linhas = construirLinhasRendimento(bets, ids);
  const comparando = ids !== "todos";
  rendimentoEstado = { bets, ids, linhas };

  titulo.textContent =
    ids === "todos"
      ? "Pontos que cada piloto rende por aposta"
      : `Rendimento por piloto — ${rendimentoRotuloSelecao(ids)}`;

  if (!linhas.length) {
    container.replaceChildren(el("p", { class: "status" }, ["Sem palpites de top6 registrados."]));
    if (graficoRendimento) {
      graficoRendimento.destroy();
      graficoRendimento = null;
    }
    return;
  }

  renderTabelaRendimento(linhas, comparando);
  if (rendimentoGraficoVisivel("piloto")) renderGraficoRendimento(linhas, ids, bets);
  else if (graficoRendimento) {
    graficoRendimento.destroy();
    graficoRendimento = null;
  }
}

// ----- Modo "por jogador" -----

function renderGraficoRendimentoPorJogador(linhas, codigos, bets) {
  const canvas = document.getElementById("rendimento-jogador-grafico");
  const comparando = codigos !== "todos";
  canvas.parentElement.style.height = `${Math.max(200, linhas.length * (comparando ? 34 : 30) + 56)}px`;

  const corTexto = corCss("--texto-fraco");
  const corGrade = corCss("--borda");
  const datasets = [
    {
      label: comparando ? rendimentoRotuloPilotos(codigos) : "Todos os pilotos",
      data: linhas.map((linha) => linha.media),
      backgroundColor: linhas.map((linha) => corRendimentoJogador(linha.playerId)),
      borderWidth: 0,
    },
  ];
  if (comparando) {
    datasets.push({
      label: "Média geral (todos os pilotos)",
      data: linhas.map((linha) => (linha.mediaGeral === null ? 0 : linha.mediaGeral)),
      backgroundColor: corGrade,
      borderWidth: 0,
    });
  }

  if (graficoRendimentoPorJogador) graficoRendimentoPorJogador.destroy();
  graficoRendimentoPorJogador = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: { labels: linhas.map((linha) => nomeJogadorBets(bets, linha.playerId)), datasets },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: {
          display: comparando,
          labels: { color: corTexto, boxWidth: 12, boxHeight: 8, font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label(item) {
              const linha = linhas[item.dataIndex];
              if (item.datasetIndex === 1) {
                return `Média geral: ${linha.mediaGeral === null ? "–" : linha.mediaGeral.toFixed(2)} pts/aposta`;
              }
              if (!linha.apostas) return "sem apostas nesse(s) piloto(s)";
              return `${linha.media.toFixed(2)} pts/aposta (${linha.apostas} apostas)`;
            },
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 2,
          ticks: { color: corTexto, stepSize: 0.5 },
          grid: { color: corGrade },
          title: { display: true, text: "Pontos por aposta (máx. 2)", color: corTexto },
        },
        y: { ticks: { color: corTexto, font: { size: 11 } }, grid: { display: false } },
      },
    },
  });
}

function renderTabelaRendimentoPorJogador(linhas, comparando, bets) {
  const container = document.getElementById("rendimento-jogador-container");
  const cabecalho = [
    el("th", { class: "num" }, ["#"]),
    el("th", {}, ["Jogador"]),
    el("th", { class: "num" }, ["Pts/aposta"]),
    comparando ? el("th", { class: "num" }, ["Média geral"]) : null,
    el("th", { class: "num" }, ["Pontos"]),
    el("th", { class: "num" }, ["Apostas"]),
    el("th", { class: "num" }, ["2 pt"]),
    el("th", { class: "num" }, ["1 pt"]),
    el("th", { class: "num" }, ["0 pt"]),
  ].filter(Boolean);

  const tabela = el("table", { class: "rendimento-tabela" }, [el("thead", {}, [el("tr", {}, cabecalho)])]);
  const tbody = el("tbody");
  linhas.forEach((linha, indice) => {
    tbody.appendChild(
      el(
        "tr",
        {},
        [
          el("td", { class: "num rendimento-pos" }, [String(indice + 1)]),
          el("td", {}, [
            linkJogador(linha.playerId, [
              el("span", { class: "piloto-chip" }, [
                el("span", {
                  class: "piloto-bolinha",
                  style: `background:${corRendimentoJogador(linha.playerId)}`,
                }),
                nomeJogadorBets(bets, linha.playerId),
              ]),
            ]),
          ]),
          el("td", { class: "num rendimento-media" }, [
            linha.apostas ? `${linha.media.toFixed(2)} ` : "– ",
            ...(comparando && linha.apostas && linha.mediaGeral !== null
              ? [badgeRendimentoGeral(linha.media, linha.mediaGeral)]
              : []),
          ]),
          comparando
            ? el("td", { class: "num" }, [linha.mediaGeral === null ? "-" : linha.mediaGeral.toFixed(2)])
            : null,
          el("td", { class: "num" }, [String(linha.pontos)]),
          el("td", { class: "num" }, [String(linha.apostas)]),
          el("td", { class: "num" }, [String(linha.exatas)]),
          el("td", { class: "num" }, [String(linha.dentro)]),
          el("td", { class: "num" }, [String(linha.fora)]),
        ].filter(Boolean)
      )
    );
  });
  tabela.appendChild(tbody);
  container.replaceChildren(el("div", { class: "rendimento-tabela-wrap" }, [tabela]));
}

function renderRendimentoPorJogador(codigos, bets) {
  const titulo = document.getElementById("rendimento-jogador-titulo");
  const container = document.getElementById("rendimento-jogador-container");

  if (Array.isArray(codigos) && !codigos.length) {
    rendimentoPorJogadorEstado = { bets, codigos, linhas: [] };
    titulo.textContent = "Pontos que cada jogador tira no top6";
    container.replaceChildren(el("p", { class: "status" }, ["Selecione ao menos um piloto."]));
    if (graficoRendimentoPorJogador) {
      graficoRendimentoPorJogador.destroy();
      graficoRendimentoPorJogador = null;
    }
    return;
  }

  const linhas = construirLinhasRendimentoPorJogador(bets, codigos);
  const comparando = codigos !== "todos";
  rendimentoPorJogadorEstado = { bets, codigos, linhas };

  titulo.textContent =
    codigos === "todos"
      ? "Pontos que cada jogador tira no top6"
      : `Rendimento no top6 — ${rendimentoRotuloPilotos(codigos)}`;

  renderTabelaRendimentoPorJogador(linhas, comparando, bets);
  if (rendimentoGraficoVisivel("jogador")) renderGraficoRendimentoPorJogador(linhas, codigos, bets);
  else if (graficoRendimentoPorJogador) {
    graficoRendimentoPorJogador.destroy();
    graficoRendimentoPorJogador = null;
  }
}

// ----- Filtro (chips) + switch de modo -----

function rendimentoGraficoVisivel(modo) {
  if (document.getElementById("secao-palpites").hidden) return false;
  if (document.getElementById("subsecao-rendimento").hidden) return false;
  return !document.getElementById(`rendimento-view-${modo}`).hidden;
}

function chipRendimento(rotulo, cor, dataAttr, valor, selecao) {
  const chip = el(
    "button",
    {
      type: "button",
      class: "rendimento-chip",
      [dataAttr]: valor,
      "aria-pressed": "false",
      style: `--cor-chip:${cor}`,
    },
    [el("span", { class: "rendimento-chip__ponto" }), rotulo]
  );
  chip.addEventListener("click", () => {
    if (selecao.has(valor)) selecao.delete(valor);
    else selecao.add(valor);
    atualizarRendimento();
  });
  return chip;
}

// A tira de chips muda de conteúdo conforme o modo: no modo "por piloto" são os
// jogadores (quem entra na conta); no modo "por jogador" são os pilotos (quais
// pilotos considerar) e todos os jogadores aparecem no gráfico.
function popularRendimentoChips() {
  const box = document.getElementById("rendimento-jogadores");
  const dica = document.getElementById("rendimento-chips-dica");
  if (rendimentoModo === "piloto") {
    box.setAttribute("aria-label", "Jogadores na conta");
    dica.textContent = "Jogadores incluídos na média de cada piloto:";
    box.replaceChildren(
      ...rendimentoJogadores.map((j) =>
        chipRendimento(j.name, corRendimentoJogador(j.player_id), "data-player", j.player_id, rendimentoSelJogadores)
      )
    );
  } else {
    box.setAttribute("aria-label", "Pilotos considerados");
    dica.textContent = "Pilotos considerados (todos os jogadores aparecem no gráfico):";
    box.replaceChildren(
      ...rendimentoPilotos.map((c) => chipRendimento(c, corPiloto(c), "data-piloto", c, rendimentoSelPilotos))
    );
  }
  sincronizarRendimentoChips();
}

function sincronizarRendimentoChips() {
  document.querySelectorAll("#rendimento-jogadores .rendimento-chip").forEach((chip) => {
    const marcado = chip.dataset.player
      ? rendimentoSelJogadores.has(chip.dataset.player)
      : rendimentoSelPilotos.has(chip.dataset.piloto);
    chip.setAttribute("aria-pressed", marcado ? "true" : "false");
  });
}

function atualizarRendimento() {
  sincronizarRendimentoChips();
  if (rendimentoModo === "piloto") renderRendimento(rendimentoIdsJogadoresAtivos(), rendimentoBets);
  else renderRendimentoPorJogador(rendimentoCodigosAtivos(), rendimentoBets);
}

function configurarRendimento() {
  document.querySelectorAll("#rendimento-modo .rendimento-modo__btn").forEach((botao) => {
    botao.addEventListener("click", () => {
      rendimentoModo = botao.dataset.modo;
      document.querySelectorAll("#rendimento-modo .rendimento-modo__btn").forEach((b) => {
        const ativo = b === botao;
        b.classList.toggle("rendimento-modo__btn--ativo", ativo);
        b.setAttribute("aria-pressed", ativo ? "true" : "false");
      });
      document.getElementById("rendimento-view-piloto").hidden = rendimentoModo !== "piloto";
      document.getElementById("rendimento-view-jogador").hidden = rendimentoModo !== "jogador";
      // Descarta o gráfico do modo que saiu de cena (evita canvas 0×0 preso).
      if (rendimentoModo === "piloto" && graficoRendimentoPorJogador) {
        graficoRendimentoPorJogador.destroy();
        graficoRendimentoPorJogador = null;
      }
      if (rendimentoModo === "jogador" && graficoRendimento) {
        graficoRendimento.destroy();
        graficoRendimento = null;
      }
      popularRendimentoChips();
      atualizarRendimento();
    });
  });

  document.querySelectorAll("#rendimento-jogadores-acoes .rendimento-jogadores__acao").forEach((botao) => {
    botao.addEventListener("click", () => {
      const marcarTudo = botao.dataset.acao === "todos";
      if (rendimentoModo === "piloto") {
        rendimentoSelJogadores.clear();
        if (marcarTudo) rendimentoJogadores.forEach((j) => rendimentoSelJogadores.add(j.player_id));
      } else {
        rendimentoSelPilotos.clear();
        if (marcarTudo) rendimentoPilotos.forEach((c) => rendimentoSelPilotos.add(c));
      }
      atualizarRendimento();
    });
  });
}

// ---------- Pilotos (distribuição da posição real no quali) ----------

// Junta, por piloto, todas as posições em que ele largou nos quali já disputados
// (results.json, rounds[].order — índice 0 = P1). `maxGrid` = maior grid visto.
function coletarPosicoesReais(results) {
  const porPiloto = new Map(); // codigo -> number[]
  let maxGrid = 0;
  for (const rodada of Object.values(results.rounds)) {
    const order = rodada.order || [];
    maxGrid = Math.max(maxGrid, order.length);
    order.forEach((codigo, indice) => {
      if (!porPiloto.has(codigo)) porPiloto.set(codigo, []);
      porPiloto.get(codigo).push(indice + 1);
    });
  }
  return { porPiloto, maxGrid };
}

// Densidade por kernel gaussiano (para o contorno do violino). Amostras poucas
// e discretas (posições 1..22), então a banda suaviza o histograma.
function densidadeGaussiana(amostras, xs, banda) {
  const n = amostras.length;
  const norm = 1 / (n * banda * Math.sqrt(2 * Math.PI));
  return xs.map((x) => {
    let soma = 0;
    for (const a of amostras) {
      const u = (x - a) / banda;
      soma += Math.exp(-0.5 * u * u);
    }
    return soma * norm;
  });
}

function mediaLista(valores) {
  return valores.reduce((s, v) => s + v, 0) / valores.length;
}

function medianaLista(valores) {
  const ord = valores.slice().sort((a, b) => a - b);
  const meio = Math.floor(ord.length / 2);
  return ord.length % 2 ? ord[meio] : (ord[meio - 1] + ord[meio]) / 2;
}

// cont[p] = quantas vezes o piloto largou exatamente na posição p.
function contagemPorPosicao(posicoes, maxGrid) {
  const cont = new Array(maxGrid + 1).fill(0);
  for (const p of posicoes) cont[p] += 1;
  return cont;
}

// Quantas vezes cada piloto parou em cada fase do quali (cont[1..3]). Vale o
// que aconteceu na sessão: `rounds[].fases` (gravado da Jolpica) diz a fase mais
// alta que o piloto disputou — quem correu o Q3 conta Q3 mesmo se desclassificado
// depois. Sem esse campo, deduz pela posição: Q3 = 1–10; Q2 = 11–15 (até 2025,
// 20 carros) ou 11–16 (2026+, 22 carros); o resto, Q1.
function contarFasesQuali(results) {
  const fimQ2 = results.season >= 2026 ? 16 : 15;
  const porPiloto = new Map(); // codigo -> [_, q1, q2, q3]
  for (const rodada of Object.values(results.rounds)) {
    (rodada.order || []).forEach((codigo, indice) => {
      const pos = indice + 1;
      const fase = (rodada.fases && rodada.fases[codigo]) || (pos <= 10 ? 3 : pos <= fimQ2 ? 2 : 1);
      if (!porPiloto.has(codigo)) porPiloto.set(codigo, [0, 0, 0, 0]);
      porPiloto.get(codigo)[fase] += 1;
    });
  }
  return porPiloto;
}

// Um "violino" horizontal por piloto (uma linha cada), ordenados pela posição
// média real crescente (quem larga melhor no topo). Cada violino é normalizado
// para a mesma espessura máxima — a dispersão aparece pela largura da forma no
// eixo X, não pela altura.
function renderPilotos(results) {
  const container = document.getElementById("pilotos-container");
  const { porPiloto, maxGrid } = coletarPosicoesReais(results);
  const fasesPorPiloto = contarFasesQuali(results);

  const pilotos = [...porPiloto.entries()]
    .map(([codigo, posicoes]) => ({
      codigo,
      posicoes,
      media: mediaLista(posicoes),
      mediana: medianaLista(posicoes),
      melhor: Math.min(...posicoes),
      pior: Math.max(...posicoes),
      fases: fasesPorPiloto.get(codigo),
    }))
    .sort((a, b) => a.media - b.media || a.codigo.localeCompare(b.codigo));

  if (!pilotos.length) {
    container.replaceChildren(el("p", { class: "status" }, ["Sem resultados de quali ainda."]));
    return;
  }

  const margemEsq = 54;
  const margemDir = 62;
  const margemTopo = 26;
  const margemBase = 28;
  const larguraPlot = 560;
  const alturaLinha = 30;
  // Colunas Q1/Q2/Q3 (quantas vezes o piloto parou em cada fase) à direita.
  const larguraColFase = 38;
  const xFases = margemEsq + larguraPlot + margemDir;
  const larguraTotal = xFases + 3 * larguraColFase + 6;
  const alturaTotal = margemTopo + pilotos.length * alturaLinha + margemBase;

  const xMin = 0.5;
  const xMax = maxGrid + 0.5;
  const escalaX = (pos) => margemEsq + ((pos - xMin) / (xMax - xMin)) * larguraPlot;

  const xs = [];
  for (let x = xMin; x <= xMax + 1e-9; x += 0.2) xs.push(x);
  const banda = 1.1;

  const corGrade = corCss("--borda");
  const corTexto = corCss("--texto-fraco");
  const corTextoForte = corCss("--texto");
  const corAcento = corCss("--acento");

  // Popup de contagem por classificação (mesmo estilo dos tooltips dos gráficos).
  const tooltip = el("div", { class: "pilotos-tooltip" });
  tooltip.hidden = true;

  function montarTooltip(piloto) {
    const cont = contagemPorPosicao(piloto.posicoes, maxGrid);
    const maxC = Math.max(...cont) || 1;
    const linhas = [];
    for (let p = 1; p <= maxGrid; p++) {
      if (!cont[p]) continue;
      linhas.push(
        el("div", { class: "pilotos-tooltip__linha" }, [
          el("span", { class: "pilotos-tooltip__pos" }, [`P${p}`]),
          el("span", { class: "pilotos-tooltip__barra-wrap" }, [
            el("span", {
              class: "pilotos-tooltip__barra",
              style: `width:${(cont[p] / maxC) * 100}%;background:${corPiloto(piloto.codigo)}`,
            }),
          ]),
          el("span", { class: "pilotos-tooltip__n" }, [String(cont[p])]),
        ])
      );
    }
    return [
      el("div", { class: "pilotos-tooltip__titulo" }, [`${piloto.codigo} · ${piloto.posicoes.length} quali`]),
      el("div", { class: "pilotos-tooltip__sub" }, [
        `média P${piloto.media.toFixed(1)} · mediana P${piloto.mediana} · melhor P${piloto.melhor} · pior P${piloto.pior}`,
      ]),
      el("div", { class: "pilotos-tooltip__sub" }, [
        `Q3 ${piloto.fases[3]}× · Q2 ${piloto.fases[2]}× · Q1 ${piloto.fases[1]}×`,
      ]),
      ...linhas,
    ];
  }

  function posicionarTooltip(evento) {
    const rect = container.getBoundingClientRect();
    let x = evento.clientX - rect.left + 14;
    const y = evento.clientY - rect.top + 14;
    if (x + tooltip.offsetWidth > container.clientWidth - 4) {
      x = evento.clientX - rect.left - tooltip.offsetWidth - 14;
    }
    tooltip.style.left = `${Math.max(4, x)}px`;
    tooltip.style.top = `${y}px`;
  }

  function ligarTooltip(alvo, piloto) {
    alvo.addEventListener("pointerenter", (evento) => {
      tooltip.replaceChildren(...montarTooltip(piloto));
      tooltip.hidden = false;
      posicionarTooltip(evento);
    });
    alvo.addEventListener("pointermove", posicionarTooltip);
    alvo.addEventListener("pointerleave", () => {
      tooltip.hidden = true;
    });
  }

  const svg = svgEl("svg", {
    class: "pilotos-svg",
    width: larguraTotal,
    height: alturaTotal,
    viewBox: `0 0 ${larguraTotal} ${alturaTotal}`,
    role: "img",
    "aria-label": "Distribuição da posição real de largada no quali por piloto",
  });

  // Faixa do topN (leve destaque de fundo).
  svg.appendChild(
    svgEl("rect", {
      x: escalaX(0.5),
      y: margemTopo,
      width: escalaX(FORMATO.top_n + 0.5) - escalaX(0.5),
      height: alturaTotal - margemTopo - margemBase,
      fill: corAcento,
      opacity: 0.06,
    })
  );

  // Gridlines verticais + rótulos P# no topo e na base.
  for (let p = 1; p <= maxGrid; p++) {
    const x = escalaX(p);
    const destaque = p === 1 || p % 5 === 0;
    svg.appendChild(
      svgEl("line", {
        x1: x,
        y1: margemTopo,
        x2: x,
        y2: alturaTotal - margemBase,
        stroke: corGrade,
        "stroke-width": destaque ? 1 : 0.5,
        "stroke-dasharray": destaque ? "0" : "2 3",
      })
    );
    if (destaque) {
      for (const y of [margemTopo - 9, alturaTotal - margemBase + 16]) {
        svg.appendChild(
          svgEl("text", { x, y, "text-anchor": "middle", "font-size": 10, fill: corTexto }, [`P${p}`])
        );
      }
    }
  }

  // Cabeçalho das colunas de fase (topo e base, como os rótulos P#) + divisória.
  // Da esquerda para a direita: Q3, Q2, Q1.
  const xColFase = (fase) => xFases + (3 - fase) * larguraColFase + larguraColFase / 2;
  for (let fase = 1; fase <= 3; fase++) {
    for (const y of [margemTopo - 9, alturaTotal - margemBase + 16]) {
      svg.appendChild(
        svgEl(
          "text",
          { x: xColFase(fase), y, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: corTexto },
          [`Q${fase}`]
        )
      );
    }
  }
  svg.appendChild(
    svgEl("line", {
      x1: xFases - 4,
      y1: margemTopo,
      x2: xFases - 4,
      y2: alturaTotal - margemBase,
      stroke: corGrade,
      "stroke-width": 1,
    })
  );

  pilotos.forEach((piloto, i) => {
    const cy = margemTopo + i * alturaLinha + alturaLinha / 2;
    const cor = corPiloto(piloto.codigo);
    const meiaAltura = alturaLinha * 0.42;

    // Contagem por fase: fundo na cor do piloto, mais forte quanto maior a
    // fração dos quali do piloto naquela fase.
    for (let fase = 1; fase <= 3; fase++) {
      const n = piloto.fases[fase];
      const cx = xColFase(fase);
      if (n) {
        svg.appendChild(
          svgEl("rect", {
            x: cx - larguraColFase / 2 + 3,
            y: cy - alturaLinha / 2 + 4,
            width: larguraColFase - 6,
            height: alturaLinha - 8,
            rx: 4,
            fill: cor,
            opacity: 0.12 + 0.5 * (n / piloto.posicoes.length),
          })
        );
      }
      svg.appendChild(
        svgEl(
          "text",
          {
            x: cx,
            y: cy + 3.5,
            "text-anchor": "middle",
            "font-size": 11,
            "font-weight": n ? 700 : 400,
            fill: n ? corTextoForte : corTexto,
          },
          [String(n)]
        )
      );
    }
    // A gaussiana nunca zera de verdade, então limitamos o contorno à janela
    // onde o piloto realmente largou (± folga) — sem isso o violino vira um
    // fio de cabelo esticado até o fim do eixo.
    const janelaMin = Math.max(xMin, piloto.melhor - 1.5);
    const janelaMax = Math.min(xMax, piloto.pior + 1.5);
    const xsJanela = xs.filter((x) => x >= janelaMin && x <= janelaMax);
    const densidades = densidadeGaussiana(piloto.posicoes, xsJanela, banda);
    const maxDens = Math.max(...densidades) || 1;

    svg.appendChild(
      svgEl("line", {
        x1: margemEsq,
        y1: cy,
        x2: margemEsq + larguraPlot,
        y2: cy,
        stroke: corGrade,
        "stroke-width": 0.5,
      })
    );

    const topo = xsJanela.map(
      (x, k) => `${escalaX(x).toFixed(1)},${(cy - (densidades[k] / maxDens) * meiaAltura).toFixed(1)}`
    );
    const base = xsJanela
      .map((x, k) => `${escalaX(x).toFixed(1)},${(cy + (densidades[k] / maxDens) * meiaAltura).toFixed(1)}`)
      .reverse();
    const violino = svgEl("path", {
      d: `M ${topo.join(" L ")} L ${base.join(" L ")} Z`,
      fill: cor,
      "fill-opacity": 0.35,
      stroke: cor,
      "stroke-width": 1,
    });
    svg.appendChild(violino);

    // Cada quali como um ponto (jitter vertical determinístico p/ não empilhar).
    piloto.posicoes.forEach((pos, k) => {
      const jitter = (((k % 5) - 2) / 2) * (meiaAltura / 3);
      svg.appendChild(
        svgEl("circle", { cx: escalaX(pos), cy: cy + jitter, r: 1.8, fill: cor, "fill-opacity": 0.55 })
      );
    });

    svg.appendChild(
      svgEl("a", { class: "link-perfil-svg", href: `?piloto=${encodeURIComponent(piloto.codigo)}` }, [
        svgEl("title", {}, [`Perfil de ${piloto.codigo}`]),
        svgEl("circle", { cx: 11, cy, r: 4, fill: cor }),
        svgEl("text", { x: 21, y: cy + 3.5, "font-size": 11, "font-weight": 700, fill: corTextoForte }, [
          piloto.codigo,
        ]),
      ])
    );
    svg.appendChild(
      svgEl("text", { x: margemEsq + larguraPlot + 8, y: cy + 3.5, "font-size": 10.5, fill: corTexto }, [
        `P${piloto.media.toFixed(1)}`,
      ])
    );

    // Área invisível cobrindo a linha inteira do piloto — alvo do popup.
    const alvo = svgEl("rect", {
      x: margemEsq,
      y: cy - alturaLinha / 2,
      width: larguraPlot,
      height: alturaLinha,
      fill: "transparent",
    });
    alvo.style.cursor = "crosshair";
    ligarTooltip(alvo, piloto);
    svg.appendChild(alvo);
  });

  const legenda = el("p", { class: "preferencia-legenda" }, [
    "Cada linha é um piloto (ordenados pela posição média real crescente, mostrada à direita). A forma " +
      "mostra em que posições ele mais larga nos quali já disputados; cada ponto é um quali. " +
      `A faixa clara à esquerda é o top${FORMATO.top_n}. As colunas Q3/Q2/Q1 contam até que fase o piloto ` +
      "foi em cada quali, como aconteceu na sessão (quem correu o Q3 conta Q3 mesmo se punido depois). " +
      "Passe o mouse numa linha para ver a contagem por posição; clique no código para abrir o perfil do piloto.",
  ]);

  container.replaceChildren(el("div", { class: "pilotos-scroll" }, [svg]), tooltip, legenda);
}

// ---------- Hall of Fame ----------

function nomeHall(hof, id) {
  return hof.nomes[id] || id;
}

function construirRankingHall(hof) {
  const contagem = new Map(); // id -> { ouro, prata, bronze, medalhasPorAno:[{ano,medalha}] }
  const registrar = (id, medalha, ano) => {
    if (!id) return;
    if (!contagem.has(id)) contagem.set(id, { ouro: 0, prata: 0, bronze: 0, medalhasPorAno: [] });
    const reg = contagem.get(id);
    reg[medalha]++;
    reg.medalhasPorAno.push({ ano: ano.ano, medalha });
  };
  for (const ano of hof.anos) {
    registrar(ano.ouro, "ouro", ano);
    registrar(ano.prata, "prata", ano);
    registrar(ano.bronze, "bronze", ano);
  }
  return [...contagem.entries()]
    .map(([id, m]) => ({ id, nome: nomeHall(hof, id), ...m }))
    .sort((a, b) => b.ouro - a.ouro || b.prata - a.prata || b.bronze - a.bronze || a.nome.localeCompare(b.nome, "pt-BR"));
}

// Tabela do "Ranking de vitórias": medalhistas primeiro (ordem 🥇/🥈/🥉), e
// depois todos os outros jogadores que já disputaram uma temporada, com 0
// medalhas, ordenados pelo somatório de pontos em todas as temporadas (desc).
function construirTabelaVitorias(hof, universo) {
  const linhas = construirRankingHall(hof);
  const jaListados = new Set(linhas.map((l) => l.id));
  const extras = universo
    ? [...universo.entries()]
        .filter(([id]) => !jaListados.has(id))
        .map(([id, dados]) => ({
          id,
          nome: dados.nome || nomeHall(hof, id),
          ouro: 0,
          prata: 0,
          bronze: 0,
          medalhasPorAno: [],
          semMedalha: true,
          pontos: dados.pontos || 0,
        }))
        .sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome, "pt-BR"))
    : [];
  const todas = [...linhas, ...extras];
  // Anexa as estatísticas do universo (participações, pontos, % de acerto e o
  // detalhamento por temporada usado nos pop-ups).
  for (const linha of todas) {
    const u = universo && universo.get(linha.id);
    linha.anos = u ? u.anos.slice() : [];
    linha.porAno = u ? u.porAno : new Map();
    linha.participacoes = linha.anos.length;
    linha.pontos = u ? u.pontos : linha.pontos || 0;
    linha.acerto = u && u.acertoDen ? (u.acertoNum / u.acertoDen) * 100 : null;
  }
  return todas;
}

const HALL_MEDALHA_EMOJI = { ouro: "🥇", prata: "🥈", bronze: "🥉" };
const HALL_MEDALHA_NOME = { ouro: "Ouro", prata: "Prata", bronze: "Bronze" };

// Pop-up flutuante do Hall of Fame — mesmo visual dos tooltips dos gráficos /
// da aba Pilotos (fundo escuro translúcido). 1ª linha do texto = título.
let _hallDicaEl = null;
function mostrarHallDica(texto, alvo) {
  if (!_hallDicaEl) {
    _hallDicaEl = el("div", { class: "hall-dica", role: "tooltip" });
    document.body.appendChild(_hallDicaEl);
  }
  _hallDicaEl.replaceChildren(
    ...texto
      .split("\n")
      .map((linha, i) =>
        el("div", { class: i === 0 ? "hall-dica__titulo" : "hall-dica__linha" }, [linha])
      )
  );
  _hallDicaEl.hidden = false;
  const r = alvo.getBoundingClientRect();
  const tt = _hallDicaEl.getBoundingClientRect();
  let left = r.left + r.width / 2 - tt.width / 2 + window.scrollX;
  left = Math.max(8, Math.min(left, window.scrollX + document.documentElement.clientWidth - tt.width - 8));
  const acima = r.top - tt.height - 10 >= 0;
  _hallDicaEl.style.left = `${left}px`;
  _hallDicaEl.style.top = `${(acima ? r.top - tt.height - 10 : r.bottom + 10) + window.scrollY}px`;
}
function esconderHallDica() {
  if (_hallDicaEl) _hallDicaEl.hidden = true;
}

// Liga o pop-up a um elemento: 1ª linha do texto vira título, o resto as linhas.
function ligarDicaHall(node, texto) {
  if (!texto) return node;
  node.classList.add("hall-tem-dica");
  node.setAttribute("tabindex", "0");
  const mostra = (e) => mostrarHallDica(texto, e.currentTarget);
  node.addEventListener("mouseenter", mostra);
  node.addEventListener("focus", mostra);
  node.addEventListener("mouseleave", esconderHallDica);
  node.addEventListener("blur", esconderHallDica);
  return node;
}

function renderRankingHall(hof, universo) {
  const linhas = construirTabelaVitorias(hof, universo);
  const fmtPct = (n) => `${n.toFixed(1).replace(".", ",")}%`;

  const thMedalha = (medalha) =>
    ligarDicaHall(
      el("th", { class: `num hall-med hall-med--${medalha}` }, [HALL_MEDALHA_EMOJI[medalha]]),
      `${HALL_MEDALHA_NOME[medalha]}\n${
        { ouro: "1º", prata: "2º", bronze: "3º" }[medalha]
      } lugar no ranking oficial da temporada`
    );

  const tabela = el("table", { class: "hall-ranking-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Jogador"]),
        thMedalha("ouro"),
        thMedalha("prata"),
        thMedalha("bronze"),
        ligarDicaHall(
          el("th", { class: "num" }, ["Pódios"]),
          "Pódios\nTotal de pódios (ouro + prata + bronze) somando todas as temporadas"
        ),
        ligarDicaHall(
          el("th", { class: "num" }, ["Participações"]),
          "Participações\nTemporadas em que o jogador disputou o bolão"
        ),
        ligarDicaHall(
          el("th", { class: "num" }, ["Pontos"]),
          "Pontos\nSoma dos pontos oficiais de todas as temporadas disputadas"
        ),
        ligarDicaHall(
          el("th", { class: "num" }, ["Acerto"]),
          "Acerto\nPontos feitos ÷ máximo possível, contando só as corridas em que palpitou (teto por corrida de cada temporada)"
        ),
        el("th", {}, [""]),
      ]),
    ]),
  ]);

  const tbody = el("tbody");
  for (const linha of linhas) {
    const total = linha.ouro + linha.prata + linha.bronze;
    const acerto = linha.acerto == null ? "—" : fmtPct(linha.acerto);
    const anosDesc = (linha.anos || []).slice().sort((a, b) => b.localeCompare(a));

    const dicaPodios =
      linha.medalhasPorAno && linha.medalhasPorAno.length
        ? [
            "Pódios por temporada",
            ...linha.medalhasPorAno
              .slice()
              .sort((a, b) => b.ano - a.ano)
              .map((m) => `${m.ano}   ${HALL_MEDALHA_EMOJI[m.medalha]} ${HALL_MEDALHA_NOME[m.medalha]}`),
          ].join("\n")
        : "Pódios por temporada\nNenhum pódio ainda";

    const dicaPart = anosDesc.length
      ? ["Temporadas disputadas", ...anosDesc].join("\n")
      : null;

    const dicaPontos = anosDesc.length
      ? [
          "Pontos por temporada",
          ...anosDesc.map((a) => `${a}   ${linha.porAno?.get(a)?.pontos ?? 0}`),
        ].join("\n")
      : null;

    const dicaAcerto = anosDesc.length
      ? [
          "Acerto por temporada",
          ...anosDesc.map((a) => {
            const d = linha.porAno?.get(a);
            return `${a}   ${d && d.acertoDen ? fmtPct((d.acertoNum / d.acertoDen) * 100) : "—"}`;
          }),
        ].join("\n")
      : null;

    // Destaque só em quem realmente ganhou aquela medalha (valor > 0);
    // quem tem 0 fica esmaecido (hall-med0).
    const celMedalha = (medalha, valor) =>
      el(
        "td",
        { class: valor > 0 ? `num hall-med hall-med--${medalha}` : "num hall-med0" },
        [String(valor)]
      );

    tbody.appendChild(
      el("tr", { class: linha.semMedalha ? "hall-linha--sem-medalha" : "" }, [
        el("td", {}, [linha.nome]),
        celMedalha("ouro", linha.ouro),
        celMedalha("prata", linha.prata),
        celMedalha("bronze", linha.bronze),
        ligarDicaHall(el("td", { class: "num" }, [String(total)]), dicaPodios),
        ligarDicaHall(el("td", { class: "num" }, [String(linha.participacoes)]), dicaPart),
        ligarDicaHall(el("td", { class: "num" }, [String(linha.pontos)]), dicaPontos),
        ligarDicaHall(el("td", { class: "num" }, [acerto]), dicaAcerto),
        el("td", { class: "hall-acessar-cel" }, [
          el("a", { class: "hall-acessar", href: `?jogador=${encodeURIComponent(linha.id)}` }, ["Acessar"]),
        ]),
      ])
    );
  }
  tabela.appendChild(tbody);
  return el("div", { class: "hall-ranking-wrap" }, [tabela]);
}

// `aqui`: temporada marcada como "Você está aqui" (null no Menu, onde nenhuma é).
function renderListaAnosHall(hof, seasons, standingsPorAno, aqui = TEMPORADA) {
  const medalhas = { ouro: "🥇", prata: "🥈", bronze: "🥉" };
  const temporadas = seasons?.temporadas || [];
  const disponiveis = new Set(temporadas.map((t) => String(t.ano)));
  const atual = String(seasons?.atual ?? "");
  // Temporada(s) ainda sem pódio no hall_of_fame.json (a atual, em andamento)
  // entram na lista sem medalhas, com o progresso de corridas.
  const comPodio = new Set(hof.anos.map((a) => String(a.ano)));
  const anos = [
    ...hof.anos,
    ...temporadas.filter((t) => !comPodio.has(String(t.ano))).map((t) => ({ ano: t.ano, emAndamento: t })),
  ].sort((a, b) => b.ano - a.ano);
  const lista = el("ul", { class: "hall-anos-lista" });
  for (const ano of anos) {
    const chave = String(ano.ano);
    const acessar =
      aqui != null && chave === String(aqui)
        ? el("span", { class: "hall-acessar hall-acessar--ativa" }, ["Você está aqui"])
        : disponiveis.has(chave)
        ? el("a", { class: "hall-acessar", href: chave === atual ? location.pathname : `?ano=${chave}` }, ["Acessar"])
        : null;
    const qtdJogadores = standingsPorAno?.get(chave)?.players?.length ?? null;
    const t = ano.emAndamento;
    const pct = t && t.rodadas_totais ? Math.round((100 * t.rodadas) / t.rodadas_totais) : null;
    lista.appendChild(
      el("li", { class: "hall-ano-item" }, [
        el("span", { class: "hall-ano-item__ano" }, [chave]),
        ...(t
          ? [el("span", { class: "hall-ano-item__andamento" }, ["🏁 Em andamento"])]
          : [
              el("span", { class: "hall-ano-item__medalha" }, [`${medalhas.ouro} ${nomeHall(hof, ano.ouro)}`]),
              el("span", { class: "hall-ano-item__medalha" }, [`${medalhas.prata} ${nomeHall(hof, ano.prata)}`]),
              el("span", { class: "hall-ano-item__medalha" }, [`${medalhas.bronze} ${nomeHall(hof, ano.bronze)}`]),
            ]),
        pct != null
          ? el(
              "span",
              { class: "hall-ano-item__progresso", title: `${t.rodadas} de ${t.rodadas_totais} corridas concluídas` },
              [
                el("span", { class: "hall-progresso-barra" }, [
                  el("span", { class: "hall-progresso-barra__cheio", style: `width:${pct}%` }),
                ]),
                `${pct}% · ${t.rodadas}/${t.rodadas_totais}`,
              ]
            )
          : null,
        qtdJogadores != null
          ? el("span", { class: "hall-ano-item__jogadores", title: "Jogadores na temporada" }, [
              `${qtdJogadores} jogadores`,
            ])
          : null,
        acessar,
      ])
    );
  }
  return lista;
}

let HALL_VISTA = "jogadores"; // "jogadores" | "temporadas"

function renderHallOfFame(hof, seasons, universo, standingsPorAno) {
  const container = document.getElementById("hall-container");
  const troca = el(
    "div",
    { class: "rendimento-modo hall-switch", role: "group", "aria-label": "Ver Hall of Fame por" },
    [
      el("button", { type: "button", class: "rendimento-modo__btn", "data-vista": "jogadores", "aria-pressed": "false" }, ["Jogadores"]),
      el("button", { type: "button", class: "rendimento-modo__btn", "data-vista": "temporadas", "aria-pressed": "false" }, ["Temporadas"]),
    ]
  );
  const alvo = el("div", { class: "hall-vista" });
  const pintar = () => {
    for (const b of troca.querySelectorAll("button")) {
      const ativo = b.dataset.vista === HALL_VISTA;
      b.classList.toggle("rendimento-modo__btn--ativo", ativo);
      b.setAttribute("aria-pressed", ativo ? "true" : "false");
    }
    alvo.replaceChildren(
      HALL_VISTA === "jogadores"
        ? renderRankingHall(hof, universo)
        : renderListaAnosHall(hof, seasons, standingsPorAno)
    );
  };
  for (const b of troca.querySelectorAll("button")) {
    b.addEventListener("click", () => {
      HALL_VISTA = b.dataset.vista;
      pintar();
    });
  }
  container.replaceChildren(troca, alvo);
  pintar();
}

// Carrega os standings de todas as temporadas de seasons.json (paralelo).
async function carregarTodasStandings() {
  const anos = (SEASONS?.temporadas || []).map((t) => String(t.ano)).sort();
  const mapa = new Map();
  await Promise.all(
    anos.map(async (ano) => {
      const st = await carregarJson(`./data/${ano}/standings.json`).catch(() => null);
      if (st) mapa.set(ano, st);
    })
  );
  return mapa;
}

// id -> { nome, anos:[...], pontos, acertoNum, acertoDen } de todo jogador que
// já apareceu num standings. `acertoNum/acertoDen` é a base do % de acerto:
// pontos feitos vs. máximo possível, contando SÓ as corridas em que o jogador
// palpitou, com o teto de cada temporada (`format.max_points`).
//   - corridas palpitadas com detalhe = chaves de `per_round`
//   - `carry_points`/`carry_rounds` = corridas palpitadas de 2021 sem detalhe
//     por corrida (só o saldo acumulado das rodadas 1–10)
// Não entram pontos de compensação (rodadas NÃO palpitadas) nem avulsos.
// Ex.: Bernardo Viana fez 8 pts em 2 corridas de 2021 (teto 10) = 8 / 20 = 40%.
function universoJogadores(standingsPorAno) {
  const universo = new Map();
  for (const [ano, st] of standingsPorAno) {
    const maxPts = Number(st.format?.max_points) || 0;
    for (const p of st.players || []) {
      if (!universo.has(p.player_id))
        universo.set(p.player_id, {
          nome: p.name,
          anos: [],
          pontos: 0,
          acertoNum: 0,
          acertoDen: 0,
          porAno: new Map(), // ano -> { pontos, acertoNum, acertoDen }
        });
      const reg = universo.get(p.player_id);
      reg.anos.push(ano);
      const pontos = Number(p.total ?? p.total_somado ?? 0) || 0;
      reg.pontos += pontos;
      let feitos = Number(p.carry_points) || 0;
      let corridas = Number(p.carry_rounds) || 0;
      for (const v of Object.values(p.per_round || {})) {
        feitos += Number(v) || 0;
        corridas++;
      }
      const temAcerto = corridas && maxPts;
      const num = temAcerto ? feitos : 0;
      const den = temAcerto ? corridas * maxPts + tetoExtraRodadas(st, p.per_round) : 0;
      reg.acertoNum += num;
      reg.acertoDen += den;
      reg.porAno.set(ano, { pontos, acertoNum: num, acertoDen: den });
    }
  }
  return universo;
}

// Carrega os results de todas as temporadas de seasons.json (paralelo).
async function carregarTodosResults() {
  const anos = (SEASONS?.temporadas || []).map((t) => String(t.ano)).sort();
  const mapa = new Map();
  await Promise.all(
    anos.map(async (ano) => {
      const r = await carregarJson(`./data/${ano}/results.json`).catch(() => null);
      if (r) mapa.set(ano, r);
    })
  );
  return mapa;
}

// Carrega os bets de todas as temporadas de seasons.json (paralelo).
async function carregarTodosBets() {
  const anos = (SEASONS?.temporadas || []).map((t) => String(t.ano)).sort();
  const mapa = new Map();
  await Promise.all(
    anos.map(async (ano) => {
      const b = await carregarJson(`./data/${ano}/bets.json`).catch(() => null);
      if (b) mapa.set(ano, b);
    })
  );
  return mapa;
}

// codigo -> Set de anos em que o piloto apareceu no grid real do quali
// (results.json, rounds[].order), varrendo todas as temporadas.
function universoPilotos(resultsPorAno) {
  const universo = new Map();
  for (const [ano, res] of resultsPorAno) {
    for (const rodada of Object.values(res.rounds || {})) {
      for (const codigo of rodada.order || []) {
        if (!universo.has(codigo)) universo.set(codigo, new Set());
        universo.get(codigo).add(ano);
      }
    }
  }
  return universo;
}

// ---------- Páginas fora da temporada (Etapa 8) ----------

// "←" do topo: sobe um nível na árvore de páginas, independente da origem
// (?menu → /; ?ano/?jogadores/?pilotos → ?menu; ?jogador → ?jogadores;
// ?piloto → ?pilotos).
function mostrarVoltar(href, rotulo) {
  const voltar = document.getElementById("btn-voltar");
  if (!voltar) return;
  voltar.href = href;
  voltar.textContent = `← ${rotulo}`;
  voltar.hidden = false;
}

// Troca a página para uma vista fora da temporada (?menu, ?jogadores,
// ?jogador, ?pilotos, ?piloto): some com as abas e as outras seções, ajusta
// título e mostra o "←".
function entrarModoPagina(secaoId, icone, titulo, voltarHref, voltarRotulo) {
  document.querySelectorAll(".secao").forEach((s) => (s.hidden = s.id !== secaoId));
  const nav = document.querySelector("header .abas");
  if (nav) nav.hidden = true;
  const h1 = document.getElementById("topo-titulo");
  if (h1 && h1.firstChild) h1.firstChild.textContent = `${icone} ${titulo}`;
  document.title = titulo;
  const badge = document.getElementById("hist-badge");
  if (badge) badge.hidden = true;
  const gazeta = document.getElementById("btn-gazeta");
  if (gazeta) gazeta.hidden = true; // Gazeta só na página geral da temporada
  mostrarVoltar(voltarHref, voltarRotulo);
}

// ---------- "Ir para" (switch de temas: jogador / piloto) ----------

// Modal genérico de escolha (reaproveita o visual do jogador-modal). `itens` é
// uma lista de {id, label, sub}; `aoEscolher(id)` roda ao clicar num item.
function abrirIrParaModal(titulo, itens, aoEscolher) {
  const modal = document.getElementById("ir-para-modal");
  const busca = el("input", {
    type: "search",
    class: "ir-para-modal__busca",
    placeholder: "Buscar…",
    "aria-label": "Buscar",
  });
  const lista = el("div", { class: "ir-para-modal__lista" });

  function pintar(filtro) {
    const f = (filtro || "").trim().toLowerCase();
    const filtrados = f ? itens.filter((it) => it.label.toLowerCase().includes(f)) : itens;
    if (!filtrados.length) {
      lista.replaceChildren(el("p", { class: "status" }, ["Nada encontrado."]));
      return;
    }
    lista.replaceChildren(
      ...filtrados.map((it) => {
        const botao = el("button", { type: "button", class: "ir-para-modal__item" }, [
          el("span", {}, [it.label]),
          it.sub ? el("small", {}, [it.sub]) : null,
        ]);
        botao.addEventListener("click", () => {
          modal.close();
          aoEscolher(it.id);
        });
        return botao;
      })
    );
  }

  busca.addEventListener("input", () => pintar(busca.value));

  const fechar = el("button", { type: "button", class: "jogador-modal__fechar", "aria-label": "Fechar" }, ["✕"]);
  fechar.addEventListener("click", () => modal.close());

  const corpo = el("div", { class: "jogador-modal__corpo" }, [
    el("div", { class: "jogador-modal__header" }, [el("h3", {}, [titulo]), fechar]),
    busca,
    lista,
  ]);
  modal.replaceChildren(corpo);
  pintar("");
  modal.showModal();
  busca.focus();
}

let _irParaJogadoresCache = null;
let _irParaPilotosCache = null;

// Abre a busca de jogadores (todos que já disputaram uma temporada) e navega
// para o perfil escolhido. Usado pelo bloco "Ir para" e pelo Menu.
async function escolherJogador() {
  if (!_irParaJogadoresCache) {
    const [hof, standingsPorAno] = await Promise.all([
      carregarJson("./data/hall_of_fame.json"),
      carregarTodasStandings(),
    ]);
    const universo = universoJogadores(standingsPorAno);
    _irParaJogadoresCache = [...universo.entries()]
      .map(([id, dados]) => ({
        id,
        label: dados.nome || nomeHall(hof, id),
        sub: dados.anos.slice().sort().join(" · "),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }
  abrirIrParaModal("👤 Escolha um jogador", _irParaJogadoresCache, (id) => {
    location.href = `${location.pathname}?jogador=${encodeURIComponent(id)}`;
  });
}

// Idem para pilotos (todos que já fizeram um quali no site).
async function escolherPiloto() {
  if (!_irParaPilotosCache) {
    const resultsPorAno = await carregarTodosResults();
    const universo = universoPilotos(resultsPorAno);
    _irParaPilotosCache = [...universo.entries()]
      .map(([codigo, anos]) => ({ id: codigo, label: codigo, sub: [...anos].sort().join(" · ") }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
  abrirIrParaModal("🏎️ Escolha um piloto", _irParaPilotosCache, (codigo) => {
    location.href = `${location.pathname}?piloto=${encodeURIComponent(codigo)}`;
  });
}

function configurarIrPara() {
  document.getElementById("btn-ir-jogador")?.addEventListener("click", escolherJogador);
  document.getElementById("btn-ir-piloto")?.addEventListener("click", escolherPiloto);
}

// ---------- Página do jogador (histórico entre temporadas) ----------

function jogadorPedido() {
  const p = new URLSearchParams(location.search).get("jogador");
  return p ? p.trim() : null;
}

// Agrega os palpites de top6 de um jogador em todas as temporadas por piloto:
// quantas vezes apostou nele e quantos pontos o top6 rendeu com esse chute.
// Retorna { geral: Map<cod,{vezes,pontos}>, porAno: Map<ano, Map<cod,...>> }.
function agregarApostasPorPiloto(betsPorAno, id) {
  const geral = new Map();
  const porAno = new Map();
  const acumula = (mapa, cod, pontos) => {
    if (!mapa.has(cod)) mapa.set(cod, { vezes: 0, pontos: 0 });
    const reg = mapa.get(cod);
    reg.vezes += 1;
    reg.pontos += pontos;
  };
  for (const [ano, bets] of betsPorAno) {
    const jogador = bets && bets.players && bets.players[id];
    if (!jogador) continue;
    const mapaAno = new Map();
    porAno.set(ano, mapaAno);
    for (const rodada of Object.values(jogador.rounds || {})) {
      for (const det of rodada.top6_detail || []) {
        if (!det.guess) continue;
        acumula(geral, det.guess, det.points || 0);
        acumula(mapaAno, det.guess, det.points || 0);
      }
    }
  }
  return { geral, porAno };
}

function jogadorCard(titulo, valorPrincipal, extra) {
  return el("div", { class: "corrida-card jogador-hist-card" }, [
    el("div", { class: "corrida-card__titulo" }, [titulo]),
    el("div", { class: "jogador-hist-card__valor" }, [valorPrincipal]),
    extra ? el("div", { class: "corrida-card__extra" }, [extra]) : null,
  ]);
}

function renderGraficoPosicaoJogador(canvas, temporadas) {
  const labels = temporadas.map((t) => String(t.ano));
  const dados = temporadas.map((t) => t.posicao);
  // +1 de folga em cima e embaixo pra não cortar o círculo / emoji da medalha.
  const maxPos = Math.max(4, ...temporadas.map((t) => t.jogadores)) + 1;
  const MEDALHA = { 1: "🥇", 2: "🥈", 3: "🥉" };
  const anoAtual = String(SEASONS?.atual ?? "");
  const ultimoIdx = temporadas.length - 1;
  // Ponto do ano atual fica tracejado ("Parcial") só enquanto a temporada não
  // terminou (rodadas consolidadas < rodadas do calendário).
  const entAtual = entradaTemporada(anoAtual);
  const atualEmAndamento = !!entAtual && entAtual.rodadas < entAtual.rodadas_totais;
  const parcialFinal = temporadas.length > 1 && labels[ultimoIdx] === anoAtual && atualEmAndamento;

  // Emoji da medalha nos pódios; número da posição (rótulo limpo) no resto.
  const pluginRotulos = {
    id: "rotulosPosicaoJogador",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(0);
      meta.data.forEach((pt, i) => {
        const pos = dados[i];
        if (pos == null) return;
        ctx.save();
        ctx.textAlign = "center";
        if (MEDALHA[pos]) {
          ctx.textBaseline = "middle";
          ctx.font = "17px system-ui, 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
          ctx.fillText(MEDALHA[pos], pt.x, pt.y);
        } else {
          ctx.textBaseline = "bottom";
          ctx.font = "700 11px system-ui, sans-serif";
          ctx.fillStyle = corCss("--texto-fraco");
          ctx.fillText(String(pos), pt.x, pt.y - 9);
        }
        ctx.restore();
      });
    },
  };

  const datasets = [
    {
      label: "Posição no ranking",
      data: dados,
      borderColor: corJogador(0),
      backgroundColor: corJogador(0),
      tension: 0.2,
      pointRadius: dados.map((p) => (MEDALHA[p] ? 0 : 4)),
      pointHoverRadius: dados.map((p) => (MEDALHA[p] ? 0 : 6)),
      spanGaps: true,
      segment: {
        borderDash: (ctx) =>
          parcialFinal && ctx.p1DataIndex === ultimoIdx ? [6, 5] : undefined,
      },
    },
  ];

  new Chart(canvas, {
    type: "line",
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const t = temporadas[ctx.dataIndex];
              return `${ctx.parsed.y}º de ${t.jogadores} jogadores`;
            },
          },
        },
      },
      scales: {
        x: {
          ticks: {
            callback(value, index) {
              const lbl = this.getLabelForValue(value);
              return parcialFinal && index === ultimoIdx ? `${lbl} Parcial` : lbl;
            },
          },
        },
        y: {
          reverse: true,
          min: 0,
          max: maxPos,
          ticks: { stepSize: 1, callback: (v) => (v >= 1 ? v : "") },
          title: { display: true, text: "Posição" },
        },
      },
    },
    plugins: [pluginRotulos],
  });
}

function renderApostasPorPiloto(container, agregado, nome) {
  const linhas = [...agregado.geral.entries()]
    .map(([cod, r]) => ({ cod, ...r }))
    .sort((a, b) => b.vezes - a.vezes || b.pontos - a.pontos || a.cod.localeCompare(b.cod));

  if (!linhas.length) {
    container.replaceChildren(el("p", { class: "status" }, ["Sem palpites de top6 registrados."]));
    return;
  }

  const tabela = el("table", { class: "corridas-tabela jogador-pilotos-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Piloto"]),
        el("th", { class: "num" }, ["Vezes apostado"]),
        el("th", { class: "num" }, ["Pontos ganhos"]),
        el("th", { class: "num" }, ["Pts / aposta"]),
        el("th", {}, [""]),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  for (const l of linhas) {
    const media = (l.pontos / l.vezes).toFixed(2).replace(".", ",");
    const abrir = () => abrirModalPilotoAno(l.cod, agregado.porAno, nome);
    const anosApostados = [...agregado.porAno.entries()]
      .filter(([, mapa]) => mapa.has(l.cod))
      .map(([ano]) => ano);
    const linha = el("tr", { class: "jogador-pilotos-tabela__linha", tabindex: "0", role: "button" }, [
      el("td", {}, [
        el("a", { class: "analise-piloto-link", href: `?piloto=${encodeURIComponent(l.cod)}` }, [
          chipPilotoEquipes(l.cod, anosApostados),
        ]),
      ]),
      el("td", { class: "num" }, [String(l.vezes)]),
      el("td", { class: "num" }, [String(l.pontos)]),
      el("td", { class: "num" }, [media]),
      el("td", { class: "num" }, [el("span", { class: "jogador-pilotos-tabela__ver" }, ["por ano ▸"])]),
    ]);
    linha.addEventListener("click", (e) => {
      if (!e.target.closest("a")) abrir();
    });
    linha.addEventListener("keydown", (e) => {
      if (e.target !== linha) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        abrir();
      }
    });
    tbody.appendChild(linha);
  }
  tabela.appendChild(tbody);
  container.replaceChildren(tabela);
}

function abrirModalPilotoAno(cod, porAno, nome) {
  const modal = document.getElementById("jogador-modal");
  const anos = [...porAno.keys()].sort((a, b) => Number(a) - Number(b));
  const corpo = el("div", { class: "jogador-modal__corpo" });

  const tabela = el("table", { class: "corridas-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Temporada"]),
        el("th", { class: "num" }, ["Vezes apostado"]),
        el("th", { class: "num" }, ["Pontos ganhos"]),
        el("th", { class: "num" }, ["Pts / aposta"]),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  let temAlgum = false;
  const anosApostados = [];
  for (const ano of anos) {
    const reg = porAno.get(ano).get(cod);
    if (!reg) continue;
    temAlgum = true;
    anosApostados.push(ano);
    const media = reg.vezes ? (reg.pontos / reg.vezes).toFixed(2).replace(".", ",") : "—";
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [String(ano)]),
        el("td", { class: "num" }, [String(reg.vezes)]),
        el("td", { class: "num" }, [String(reg.pontos)]),
        el("td", { class: "num" }, [media]),
      ])
    );
  }
  tabela.appendChild(tbody);

  corpo.append(
    el("div", { class: "jogador-modal__header" }, [
      el("h3", {}, [`${nome} · apostas em `, chipPilotoEquipes(cod, anosApostados), " por temporada"]),
      el("button", { type: "button", class: "jogador-modal__fechar", "aria-label": "Fechar" }, ["✕"]),
    ]),
    temAlgum ? tabela : el("p", { class: "status" }, ["Sem apostas neste piloto."])
  );

  modal.replaceChildren(corpo);
  corpo.querySelector(".jogador-modal__fechar").addEventListener("click", () => modal.close());
  modal.showModal();
}

modalFechaAoClicarFora();
function modalFechaAoClicarFora() {
  document.addEventListener("click", (e) => {
    const modal = document.getElementById("jogador-modal");
    if (modal && modal.open && e.target === modal) modal.close();
  });
}

async function renderPaginaJogador(id, hof, standingsPreload, universo) {
  const nome = (universo && universo.get(id) && universo.get(id).nome) || nomeHall(hof, id);
  entrarModoPagina("secao-jogador", "👤", `Jogador ${nome} — Histórico`, "?jogadores", "Jogadores");

  const status = document.getElementById("jogador-status");
  const container = document.getElementById("jogador-container");
  status.textContent = "Carregando histórico…";

  const anos = (SEASONS.temporadas || []).map((t) => String(t.ano)).sort((a, b) => Number(a) - Number(b));
  const standingsPorAno = standingsPreload || new Map();
  const betsPorAno = new Map();
  await Promise.all(
    anos.map(async (ano) => {
      const tarefas = [carregarJson(`./data/${ano}/bets.json`).catch(() => null)];
      if (!standingsPorAno.has(ano)) {
        tarefas.push(carregarJson(`./data/${ano}/standings.json`).catch(() => null));
      }
      const [bt, st] = await Promise.all(tarefas);
      if (bt) betsPorAno.set(ano, bt);
      if (st) standingsPorAno.set(ano, st);
    })
  );

  const temporadas = [];
  for (const ano of anos) {
    const st = standingsPorAno.get(ano);
    if (!st) continue;
    const jogador = st.players.find((p) => p.player_id === id);
    if (!jogador) continue;
    temporadas.push({ ano, posicao: jogador.position, jogadores: st.players.length });
  }

  const medalhas = construirRankingHall(hof).find((l) => l.id === id) || { ouro: 0, prata: 0, bronze: 0 };
  const totalMedalhas = medalhas.ouro + medalhas.prata + medalhas.bronze;
  const agregado = agregarApostasPorPiloto(betsPorAno, id);

  status.textContent = "";
  container.replaceChildren();

  const cards = el("div", { class: "corridas-cards" }, [
    el("div", { class: "corrida-card jogador-hist-card jogador-hist-card--linha" }, [
      el("div", { class: "corrida-card__titulo" }, ["Medalhas"]),
      el("div", { class: "jogador-hist-card__valor" }, [String(totalMedalhas)]),
      el("div", { class: "jogador-medalhas" }, [
        el("span", { class: "jogador-medalhas__item" }, [el("strong", {}, [String(medalhas.ouro)]), " 🥇"]),
        el("span", { class: "jogador-medalhas__item" }, [el("strong", {}, [String(medalhas.prata)]), " 🥈"]),
        el("span", { class: "jogador-medalhas__item" }, [el("strong", {}, [String(medalhas.bronze)]), " 🥉"]),
      ]),
    ]),
    jogadorCard(
      "Temporadas disputadas",
      String(temporadas.length),
      temporadas.map((t) => t.ano).join(" · ") || "—"
    ),
  ]);
  container.appendChild(cards);

  if (temporadas.length) {
    const wrap = el("div", { class: "temporada-grafico-wrap" }, [
      el("h3", { class: "temporada-grafico-titulo" }, ["Posição no ranking por temporada"]),
      el("div", { class: "temporada-grafico-canvas" }, [el("canvas", { id: "jogador-grafico-posicao" })]),
    ]);
    container.appendChild(wrap);
    renderGraficoPosicaoJogador(document.getElementById("jogador-grafico-posicao"), temporadas);
  }

  container.appendChild(
    el("div", { class: "secao-intro" }, [
      el("h3", {}, ["Apostas por piloto"]),
      el("p", {}, [
        "Quantas vezes ",
        nome,
        " colocou cada piloto no top6 (todas as temporadas somadas) e quantos pontos esse chute rendeu. Toque numa linha para ver a separação por ano.",
      ]),
    ])
  );
  const badgesRendimento = badgesTrunfoDecepcao(agregado);
  if (badgesRendimento) container.appendChild(badgesRendimento);

  const tabelaPilotos = el("div", { id: "jogador-pilotos-container" });
  container.appendChild(tabelaPilotos);
  renderApostasPorPiloto(tabelaPilotos, agregado, nome);
}

// Melhor e pior (piloto, temporada) pelo pts/aposta do top6 — só contam pares
// em que o jogador apostou naquele piloto ao menos 5 vezes na temporada.
function badgesTrunfoDecepcao(agregado) {
  const pares = [];
  for (const [ano, mapa] of agregado.porAno) {
    for (const [cod, r] of mapa) {
      if (r.vezes >= 5) pares.push({ ano, cod, vezes: r.vezes, pontos: r.pontos, media: r.pontos / r.vezes });
    }
  }
  if (!pares.length) return null;
  pares.sort((a, b) => b.media - a.media || b.vezes - a.vezes || b.pontos - a.pontos);
  const trunfo = pares[0];
  const decepcao = pares[pares.length - 1];

  const card = (titulo, p, classe) =>
    el("div", { class: `corrida-card jogador-hist-card jogador-destaque ${classe}` }, [
      el("div", { class: "corrida-card__titulo" }, [titulo]),
      el("div", { class: "jogador-hist-card__valor" }, [p.media.toFixed(1).replace(".", ","), " pts/aposta"]),
      el("div", { class: "corrida-card__extra" }, [
        `${p.cod} · ${p.ano} — ${p.pontos} pts em ${p.vezes} apostas`,
      ]),
    ]);

  const cards = [card("Maior trunfo", trunfo, "jogador-destaque--trunfo")];
  if (decepcao !== trunfo) cards.push(card("Maior decepção", decepcao, "jogador-destaque--decepcao"));
  return el("div", { class: "corridas-cards jogador-destaques" }, cards);
}

// ---------- Página do piloto (histórico entre temporadas) ----------

function pilotoPedido() {
  const p = new URLSearchParams(location.search).get("piloto");
  return p ? p.trim().toUpperCase() : null;
}

// Maior grid visto nas temporadas informadas (todas as corridas, não só as do
// piloto) — usado como escala do eixo de posição do violino vertical.
function coletarMaxGridAnos(resultsPorAno, anos) {
  let maxGrid = 0;
  for (const ano of anos) {
    const res = resultsPorAno.get(ano);
    if (!res) continue;
    for (const rodada of Object.values(res.rounds || {})) {
      maxGrid = Math.max(maxGrid, (rodada.order || []).length);
    }
  }
  return maxGrid;
}

// Um violino VERTICAL por temporada (eixo de posição na vertical, P1 no topo),
// releitura de renderPilotos (aba Pilotos) com os eixos trocados: lá cada linha
// era um piloto; aqui cada coluna é um ano do mesmo piloto.
function renderViolinoPilotoPorAno(codigo, porAno, maxGrid, equipesPorAno) {
  const container = document.getElementById("piloto-violino-container");
  const anos = [...porAno.keys()].sort((a, b) => Number(a) - Number(b));

  if (!anos.length || !maxGrid) {
    container.replaceChildren(el("p", { class: "status" }, ["Sem quali disputados registrados."]));
    return;
  }

  const margemEsq = 30;
  const margemDir = 30;
  const margemTopo = 36;
  const margemBase = 34;
  const alturaPlot = 420;
  const larguraColuna = 74;
  const larguraTotal = margemEsq + anos.length * larguraColuna + margemDir;
  const alturaTotal = margemTopo + alturaPlot + margemBase;

  const yMin = 0.5;
  const yMax = maxGrid + 0.5;
  const escalaY = (pos) => margemTopo + ((pos - yMin) / (yMax - yMin)) * alturaPlot;

  const ys = [];
  for (let y = yMin; y <= yMax + 1e-9; y += 0.2) ys.push(y);
  const banda = 1.1;

  const corGrade = corCss("--borda");
  const corTexto = corCss("--texto-fraco");
  const corTextoForte = corCss("--texto");
  const corAcento = corCss("--acento");

  const tooltip = el("div", { class: "pilotos-tooltip" });
  tooltip.hidden = true;

  function statsAno(posicoes) {
    return {
      posicoes,
      media: mediaLista(posicoes),
      mediana: medianaLista(posicoes),
      melhor: Math.min(...posicoes),
      pior: Math.max(...posicoes),
    };
  }

  function montarTooltip(ano, dados, cor) {
    const cont = contagemPorPosicao(dados.posicoes, maxGrid);
    const maxC = Math.max(...cont) || 1;
    const linhas = [];
    for (let p = 1; p <= maxGrid; p++) {
      if (!cont[p]) continue;
      linhas.push(
        el("div", { class: "pilotos-tooltip__linha" }, [
          el("span", { class: "pilotos-tooltip__pos" }, [`P${p}`]),
          el("span", { class: "pilotos-tooltip__barra-wrap" }, [
            el("span", {
              class: "pilotos-tooltip__barra",
              style: `width:${(cont[p] / maxC) * 100}%;background:${cor}`,
            }),
          ]),
          el("span", { class: "pilotos-tooltip__n" }, [String(cont[p])]),
        ])
      );
    }
    return [
      el("div", { class: "pilotos-tooltip__titulo" }, [`${ano} · ${dados.posicoes.length} quali`]),
      el("div", { class: "pilotos-tooltip__sub" }, [
        `média P${dados.media.toFixed(1)} · mediana P${dados.mediana} · melhor P${dados.melhor} · pior P${dados.pior}`,
      ]),
      ...linhas,
    ];
  }

  function posicionarTooltip(evento) {
    const rect = container.getBoundingClientRect();
    let x = evento.clientX - rect.left + 14;
    const y = evento.clientY - rect.top + 14;
    if (x + tooltip.offsetWidth > container.clientWidth - 4) {
      x = evento.clientX - rect.left - tooltip.offsetWidth - 14;
    }
    tooltip.style.left = `${Math.max(4, x)}px`;
    tooltip.style.top = `${y}px`;
  }

  function ligarTooltip(alvo, ano, dados, cor) {
    alvo.addEventListener("pointerenter", (evento) => {
      tooltip.replaceChildren(...montarTooltip(ano, dados, cor));
      tooltip.hidden = false;
      posicionarTooltip(evento);
    });
    alvo.addEventListener("pointermove", posicionarTooltip);
    alvo.addEventListener("pointerleave", () => {
      tooltip.hidden = true;
    });
  }

  const svg = svgEl("svg", {
    class: "pilotos-svg",
    width: larguraTotal,
    height: alturaTotal,
    viewBox: `0 0 ${larguraTotal} ${alturaTotal}`,
    role: "img",
    "aria-label": `Distribuição da posição real de largada de ${codigo} por temporada`,
  });

  // Faixa do topN (destaque de fundo) — aqui horizontal, no topo do plot.
  svg.appendChild(
    svgEl("rect", {
      x: margemEsq,
      y: escalaY(0.5),
      width: larguraTotal - margemEsq - margemDir,
      height: escalaY(FORMATO.top_n + 0.5) - escalaY(0.5),
      fill: corAcento,
      opacity: 0.06,
    })
  );

  // Gridlines horizontais + rótulos P# na esquerda e na direita.
  for (let p = 1; p <= maxGrid; p++) {
    const y = escalaY(p);
    const destaque = p === 1 || p % 5 === 0;
    svg.appendChild(
      svgEl("line", {
        x1: margemEsq,
        y1: y,
        x2: larguraTotal - margemDir,
        y2: y,
        stroke: corGrade,
        "stroke-width": destaque ? 1 : 0.5,
        "stroke-dasharray": destaque ? "0" : "2 3",
      })
    );
    if (destaque) {
      for (const x of [margemEsq - 10, larguraTotal - margemDir + 10]) {
        svg.appendChild(
          svgEl("text", { x, y: y + 3.5, "text-anchor": "middle", "font-size": 10, fill: corTexto }, [`P${p}`])
        );
      }
    }
  }

  anos.forEach((ano, i) => {
    const dados = statsAno(porAno.get(ano));
    const cor = corPilotoNoAno(codigo, ano);
    const cx = margemEsq + i * larguraColuna + larguraColuna / 2;
    const meiaLargura = larguraColuna * 0.36;
    // Mesma lógica de janela do violino horizontal: a gaussiana nunca zera, então
    // recortamos ao redor de onde o piloto realmente largou naquele ano.
    const janelaMin = Math.max(yMin, dados.melhor - 1.5);
    const janelaMax = Math.min(yMax, dados.pior + 1.5);
    const ysJanela = ys.filter((y) => y >= janelaMin && y <= janelaMax);
    const densidades = densidadeGaussiana(dados.posicoes, ysJanela, banda);
    const maxDens = Math.max(...densidades) || 1;

    svg.appendChild(
      svgEl("line", {
        x1: cx,
        y1: margemTopo,
        x2: cx,
        y2: margemTopo + alturaPlot,
        stroke: corGrade,
        "stroke-width": 0.5,
      })
    );

    const esquerda = ysJanela.map(
      (y, k) => `${(cx - (densidades[k] / maxDens) * meiaLargura).toFixed(1)},${escalaY(y).toFixed(1)}`
    );
    const direita = ysJanela
      .map((y, k) => `${(cx + (densidades[k] / maxDens) * meiaLargura).toFixed(1)},${escalaY(y).toFixed(1)}`)
      .reverse();
    const violino = svgEl("path", {
      d: `M ${esquerda.join(" L ")} L ${direita.join(" L ")} Z`,
      fill: cor,
      "fill-opacity": 0.35,
      stroke: cor,
      "stroke-width": 1,
    });
    svg.appendChild(violino);

    // Cada quali como um ponto (jitter horizontal determinístico p/ não empilhar).
    dados.posicoes.forEach((pos, k) => {
      const jitter = (((k % 5) - 2) / 2) * (meiaLargura / 3);
      svg.appendChild(
        svgEl("circle", { cx: cx + jitter, cy: escalaY(pos), r: 1.8, fill: cor, "fill-opacity": 0.55 })
      );
    });

    const equipe = (equipesPorAno.get(ano) || []).join(" / ") || equipePilotoNoAno(codigo, ano);
    if (equipe) {
      svg.appendChild(
        svgEl(
          "text",
          { x: cx, y: margemTopo - 22, "text-anchor": "middle", "font-size": 9, fill: corTexto },
          [equipe]
        )
      );
    }
    svg.appendChild(
      svgEl(
        "text",
        { x: cx, y: margemTopo - 9, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: corTextoForte },
        [ano]
      )
    );
    svg.appendChild(
      svgEl(
        "text",
        { x: cx, y: margemTopo + alturaPlot + 18, "text-anchor": "middle", "font-size": 10.5, fill: corTexto },
        [`P${dados.media.toFixed(1)}`]
      )
    );

    // Área invisível cobrindo a coluna inteira do ano — alvo do popup.
    const alvo = svgEl("rect", {
      x: margemEsq + i * larguraColuna,
      y: margemTopo,
      width: larguraColuna,
      height: alturaPlot,
      fill: "transparent",
    });
    alvo.style.cursor = "crosshair";
    ligarTooltip(alvo, ano, dados, cor);
    svg.appendChild(alvo);
  });

  const legenda = el("p", { class: "preferencia-legenda" }, [
    `Cada coluna é uma temporada em que ${codigo} correu. A forma mostra em que posições ele mais largou nos quali ` +
      `daquele ano; cada ponto é um quali. A faixa clara no topo é o top${FORMATO.top_n}. Passe o mouse numa coluna ` +
      "para ver a contagem por posição.",
  ]);

  container.replaceChildren(el("div", { class: "pilotos-scroll" }, [svg]), tooltip, legenda);
}

// Agrega, por jogador, as apostas de top6 num piloto específico (todas as
// temporadas): quantas vezes apostou, quantos pontos rendeu e em que posição
// média (P1–P6) costuma colocá-lo.
function agregarJogadoresPorPiloto(betsPorAno, codigo) {
  const mapa = new Map(); // player_id -> {nome, vezes, pontos, posSoma, posCount}
  for (const [, bets] of betsPorAno) {
    if (!bets || !bets.players) continue;
    for (const [id, jogador] of Object.entries(bets.players)) {
      for (const rodada of Object.values(jogador.rounds || {})) {
        for (const det of rodada.top6_detail || []) {
          if (det.guess !== codigo) continue;
          if (!mapa.has(id)) {
            mapa.set(id, { id, nome: jogador.name || id, vezes: 0, pontos: 0, posSoma: 0, posCount: 0 });
          }
          const reg = mapa.get(id);
          reg.vezes += 1;
          reg.pontos += det.points || 0;
          if (det.pos != null) {
            reg.posSoma += det.pos;
            reg.posCount += 1;
          }
        }
      }
    }
  }
  return [...mapa.values()].sort(
    (a, b) => b.pontos / b.vezes - a.pontos / a.vezes || b.vezes - a.vezes || a.nome.localeCompare(b.nome, "pt-BR")
  );
}

let graficoJogadoresPorPiloto = null;

function renderGraficoJogadoresPorPiloto(canvas, linhas, codigo) {
  canvas.parentElement.style.height = `${Math.max(200, linhas.length * 32 + 56)}px`;

  const corTexto = corCss("--texto-fraco");
  const corGrade = corCss("--borda");

  if (graficoJogadoresPorPiloto) graficoJogadoresPorPiloto.destroy();
  graficoJogadoresPorPiloto = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: linhas.map((l) => l.nome),
      datasets: [
        {
          label: `Pts/aposta em ${codigo}`,
          data: linhas.map((l) => l.pontos / l.vezes),
          backgroundColor: linhas.map((l, i) => corJogador(i)),
          borderWidth: 0,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label(item) {
              const l = linhas[item.dataIndex];
              return `${(l.pontos / l.vezes).toFixed(2)} pts/aposta (${l.vezes} apostas, ${l.pontos} pts)`;
            },
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 2,
          ticks: { color: corTexto, stepSize: 0.5 },
          grid: { color: corGrade },
          title: { display: true, text: "Pontos por aposta (máx. 2)", color: corTexto },
        },
        y: { ticks: { color: corTexto, font: { size: 11 } }, grid: { display: false } },
      },
    },
  });
}

async function renderPaginaPiloto(codigo, anosSet, resultsPorAno, betsPorAno) {
  entrarModoPagina("secao-piloto", "🏎️", `Piloto ${codigo} — Histórico`, "?pilotos", "Pilotos");

  const status = document.getElementById("piloto-status");
  const container = document.getElementById("piloto-container");
  status.textContent = "";
  container.replaceChildren();

  const anos = [...anosSet].sort((a, b) => Number(a) - Number(b));

  // Posições reais do piloto, por ano (results.json, rounds[].order).
  const porAno = new Map();
  for (const ano of anos) {
    const res = resultsPorAno.get(ano);
    if (!res) continue;
    const posicoes = [];
    for (const rodada of Object.values(res.rounds || {})) {
      const idx = (rodada.order || []).indexOf(codigo);
      if (idx >= 0) posicoes.push(idx + 1);
    }
    if (posicoes.length) porAno.set(ano, posicoes);
  }
  const maxGrid = coletarMaxGridAnos(resultsPorAno, [...porAno.keys()]);
  const totalQuali = [...porAno.values()].reduce((s, arr) => s + arr.length, 0);
  const equipesPorAno = equipesDoPilotoPorAno(codigo);

  container.appendChild(
    el("div", { class: "corridas-cards" }, [
      jogadorCard("Temporadas disputadas", String(porAno.size), [...porAno.keys()].join(" · ") || "—"),
      jogadorCard("Quali disputados", String(totalQuali)),
      jogadorCard("Equipes", String(new Set([...equipesPorAno.values()].flat()).size), resumoEquipes(equipesPorAno)),
    ])
  );

  const wrapViolino = el("div", { class: "temporada-grafico-wrap" }, [
    el("h3", { class: "temporada-grafico-titulo" }, ["Posição real de largada no quali, por temporada"]),
    el("div", { id: "piloto-violino-container", class: "pilotos-container" }),
  ]);
  container.appendChild(wrapViolino);
  renderViolinoPilotoPorAno(codigo, porAno, maxGrid, equipesPorAno);
  container.appendChild(tabelaPilotoAnoAno(codigo, { resultsPorAno, betsPorAno }));

  container.appendChild(
    el("div", { class: "secao-intro" }, [
      el("h3", {}, [`Quem mais aposta em ${codigo}`]),
      el("p", {}, [
        `Para cada jogador que já colocou ${codigo} no top6 (todas as temporadas somadas), quantas vezes apostou, `,
        "quantos pontos esse chute rendeu e em que posição costuma colocá-lo.",
      ]),
    ])
  );

  const agregadoJogadores = agregarJogadoresPorPiloto(betsPorAno, codigo);
  if (!agregadoJogadores.length) {
    container.appendChild(el("p", { class: "status" }, ["Nenhum jogador apostou nesse piloto ainda."]));
    return;
  }

  const wrapGrafico = el("div", { class: "rendimento-grafico-wrap" }, [
    el("h3", { class: "rendimento-grafico-titulo" }, [`Pontos por aposta em ${codigo}, por jogador`]),
    el("div", { class: "rendimento-grafico-canvas", id: "piloto-jogadores-canvas-wrap" }, [
      el("canvas", { id: "piloto-jogadores-grafico" }),
    ]),
  ]);
  container.appendChild(wrapGrafico);
  renderGraficoJogadoresPorPiloto(document.getElementById("piloto-jogadores-grafico"), agregadoJogadores, codigo);

  const tabela = el("table", { class: "corridas-tabela rendimento-tabela" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Jogador"]),
        el("th", { class: "num" }, ["Vezes apostado"]),
        el("th", { class: "num" }, ["Pontos ganhos"]),
        el("th", { class: "num" }, ["Pts / aposta"]),
        el("th", { class: "num" }, ["Posição média apostada"]),
      ]),
    ]),
  ]);
  const tbody = el("tbody");
  for (const j of agregadoJogadores) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [el("a", { class: "analise-jogador", href: `?jogador=${encodeURIComponent(j.id)}` }, [j.nome])]),
        el("td", { class: "num" }, [String(j.vezes)]),
        el("td", { class: "num" }, [String(j.pontos)]),
        el("td", { class: "num" }, [(j.pontos / j.vezes).toFixed(2).replace(".", ",")]),
        el("td", { class: "num" }, [j.posCount ? `P${(j.posSoma / j.posCount).toFixed(1)}` : "—"]),
      ])
    );
  }
  tabela.appendChild(tbody);
  container.appendChild(el("div", { class: "rendimento-tabela-wrap" }, [tabela]));
}

// ---------- Ponto extra (Ranking / Ponto extra) ----------

// Piloto da rodada ao longo da temporada: quantas vezes cada piloto foi o
// escolhido (com a rodada, a bandeira e onde ele largou) e quem cravou a
// posição. Só existe em temporadas com bônus (FORMATO.bonus) — nas outras a
// sub-aba some. Tudo sai de standings/bets/results, sem dado novo.
// Cada item de `rodadas` é uma ESCOLHA (rodada × piloto da rodada): numa rodada
// com dois pilotos (Interlagos 2026) entram dois itens, cada um com o seu
// `bonus_driver` e `bonusIdx` (posição dele em `pilotosDaRodada`).
function coletarPontoExtra(standings, bets, results) {
  const rodadas = (standings.rounds || [])
    .filter((r) => r.bonus_driver)
    .slice()
    .sort((a, b) => a.round - b.round)
    .flatMap((r) => {
      const ordem = results?.rounds?.[String(r.round)]?.order || [];
      const pilotos = pilotosDaRodada(r);
      return pilotos.map((cod, bonusIdx) => {
        const idx = ordem.indexOf(cod);
        return {
          ...r, bonus_driver: cod, bonusIdx, nPilotos: pilotos.length,
          realPos: idx >= 0 ? idx + 1 : null, palpites: 0, acertos: [],
        };
      });
    });
  const porRound = new Map();
  for (const r of rodadas) {
    if (!porRound.has(r.round)) porRound.set(r.round, []);
    porRound.get(r.round).push(r);
  }

  const jogadores = new Map(); // player_id -> {id, name, palpites, acertos[], trave, pontos}
  for (const jogador of Object.values(bets.players)) {
    for (const rd of Object.values(jogador.rounds)) {
      const escolhas = porRound.get(rd.round);
      if (!escolhas || rd.bonus_guess == null) continue;
      if (!jogadores.has(jogador.player_id)) {
        jogadores.set(jogador.player_id, {
          id: jogador.player_id, name: jogador.name, palpites: 0, acertos: [], trave: 0, pontos: 0,
        });
      }
      const j = jogadores.get(jogador.player_id);
      const chutes = chutesBonus(rd);
      for (const rodada of escolhas) {
        const chute = chutes[rodada.bonusIdx];
        if (!chute) continue;
        j.palpites++;
        rodada.palpites++;
        const real = chute.real_pos ?? rodada.realPos;
        if (chute.points > 0) {
          j.acertos.push({ rodada, pos: chute.guess });
          j.pontos += chute.points;
          rodada.acertos.push(j.name);
        } else if (real != null && chute.guess && Math.abs(Number(chute.guess) - real) === 1) {
          j.trave++;
        }
      }
    }
  }

  const porPiloto = new Map(); // cod -> [rodadas]
  for (const r of rodadas) {
    if (!porPiloto.has(r.bonus_driver)) porPiloto.set(r.bonus_driver, []);
    porPiloto.get(r.bonus_driver).push(r);
  }
  return { rodadas, jogadores, porPiloto };
}

function pePercentual(parte, todo) {
  return todo ? `${Math.round((parte / todo) * 100)}%` : "—";
}

function peBandeira(rodada) {
  const info = CIRCUITOS[rodada.circuit];
  return info?.iso
    ? el("img", { class: "pe-bandeira", src: `./flags/${info.iso}.svg`, alt: "", loading: "lazy", "aria-hidden": "true" })
    : el("span", { class: "pe-bandeira", "aria-hidden": "true" }, ["🏁"]);
}

function peTile(valor, rotulo, extra) {
  return el("div", { class: "pe-tile" }, [
    el("span", { class: "pe-tile__valor" }, [valor]),
    el("span", { class: "pe-tile__rotulo" }, [rotulo]),
    extra ? el("span", { class: "pe-tile__extra" }, [extra]) : null,
  ]);
}

// Um "bloco" por rodada em que o piloto foi o escolhido: bandeira, onde ele
// largou, a rodada e, se alguém cravou, quantos. Pop-up = o do Hall of Fame
// (mesmo visual dos tooltips dos gráficos).
function peBlocoRodada(r) {
  const n = r.acertos.length;
  const pais = CIRCUITOS[r.circuit]?.pais || r.race;
  const dica =
    `R${r.round} · ${r.race} (${pais})\n${r.bonus_driver} largou ${r.realPos ? `P${r.realPos}` : "sem posição"}` +
    `\n${n ? `${n} de ${r.palpites} cravaram: ${r.acertos.join(", ")}` : `Ninguém cravou (${r.palpites} palpites)`}`;
  const bloco = el("span", { class: "pe-rodada" + (n ? " pe-rodada--acerto" : "") }, [
    peBandeira(r),
    el("span", { class: "pe-rodada__info" }, [
      el("strong", {}, [r.realPos ? `P${r.realPos}` : "—"]),
      el("span", {}, [`R${r.round}`]),
    ]),
    n ? el("span", { class: "pe-rodada__acertos", "aria-label": `${n} acertos` }, [String(n)]) : null,
  ]);
  return ligarDicaHall(bloco, dica);
}

// Todos os pilotos da temporada agrupados pela equipe principal (EQUIPES do
// ano), com os blocos das rodadas em que cada um foi o escolhido. Piloto que
// nunca foi — e equipe sem nenhum escolhido — fica em cinza. Escolhido sem
// equipe conhecida cai em "Outros", para nada sumir.
function peGradeEquipes(porPiloto) {
  const grupos = new Map(); // chave -> {nome, cor, pilotos: [{cod, rs}], vezes}
  const grupo = (chave) => {
    if (!grupos.has(chave)) {
      const info = chave ? infoEquipe(chave, TEMPORADA) : { nome: "Outros", cor: COR_EQUIPE_PADRAO };
      grupos.set(chave, { ...info, pilotos: [], vezes: 0 });
    }
    return grupos.get(chave);
  };
  const cods = new Set([...Object.keys(EQUIPES[String(TEMPORADA)]?.pilotos || {}), ...porPiloto.keys()]);
  for (const cod of cods) {
    const g = grupo(chavesEquipesPiloto(cod, TEMPORADA)[0] || "");
    const rs = porPiloto.get(cod) || [];
    g.pilotos.push({ cod, rs });
    g.vezes += rs.length;
  }
  const equipes = [...grupos.values()].sort((a, b) => b.vezes - a.vezes || a.nome.localeCompare(b.nome));
  return el(
    "div",
    { class: "pe-equipes" },
    equipes.map((g) => {
      g.pilotos.sort((a, b) => b.rs.length - a.rs.length || a.cod.localeCompare(b.cod));
      return el("div", { class: "pe-equipe" + (g.vezes ? "" : " pe-equipe--nunca"), style: `--cor-equipe:${g.cor}` }, [
        el("div", { class: "pe-equipe__topo" }, [
          el("span", { class: "pe-equipe__nome" }, [g.nome]),
          el("span", { class: "pe-equipe__qtd" }, [g.vezes ? `${g.vezes}×` : "—"]),
        ]),
        ...g.pilotos.map(({ cod, rs }) =>
          el("div", { class: "pe-equipe__piloto" + (rs.length ? "" : " pe-equipe__piloto--nunca") }, [
            el("span", { class: "pe-equipe__cod" }, [cod]),
            el("span", { class: "pe-equipe__vezes" }, [rs.length ? `${rs.length}×` : "—"]),
            rs.length ? el("div", { class: "pe-equipe__rodadas" }, rs.map(peBlocoRodada)) : null,
          ])
        ),
      ]);
    })
  );
}

function renderPontoExtra(standings, bets, results) {
  const container = document.getElementById("pontoextra-container");
  const status = document.getElementById("pontoextra-status");
  if (!container) return;
  const { rodadas, jogadores, porPiloto } = coletarPontoExtra(standings, bets, results);
  if (!rodadas.length) {
    status.textContent = "Nenhuma rodada com piloto da rodada ainda.";
    container.replaceChildren();
    return;
  }
  status.hidden = true;

  const bp = FORMATO.bonus_points;
  const totalPalpites = rodadas.reduce((s, r) => s + r.palpites, 0);
  const totalAcertos = rodadas.reduce((s, r) => s + r.acertos.length, 0);
  const nRodadas = new Set(rodadas.map((r) => r.round)).size;
  const especiais = [...new Map(rodadas.filter((r) => r.nPilotos > 1).map((r) => [r.round, r])).values()];
  const pilotos = [...porPiloto.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])
  );
  const maxVezes = pilotos[0][1].length;
  const maisEscolhidos = pilotos.filter(([, rs]) => rs.length === maxVezes).map(([cod]) => cod);

  // Resumo
  const resumo = el("div", { class: "pe-tiles" }, [
    peTile(String(nRodadas), nRodadas === 1 ? "rodada" : "rodadas",
      especiais.length ? `${rodadas.length} escolhas (${especiais.map((r) => `R${r.round}`).join(", ")} com ${especiais[0].nPilotos} pilotos)` : null),
    peTile(String(porPiloto.size), "pilotos diferentes"),
    peTile(
      String(totalAcertos),
      totalAcertos === 1 ? "acerto" : "acertos",
      `${pePercentual(totalAcertos, totalPalpites)} dos ${totalPalpites} palpites`
    ),
    maxVezes === 1
      ? peTile("1×", "cada piloto", "ninguém se repetiu")
      : peTile(
          `${maxVezes}×`,
          maisEscolhidos.length > 1 ? "mais escolhidos" : "mais escolhido",
          maisEscolhidos.length > 4 ? `${maisEscolhidos.length} pilotos empatados` : maisEscolhidos.join(" · ")
        ),
  ]);

  // Quantas vezes cada piloto foi o escolhido
  const cardPilotos = el("div", { class: "pe-card" }, [
    el("h3", { class: "temporada-grafico-titulo" }, ["Quantas vezes cada piloto foi o da rodada"]),
    el("p", { class: "pe-card__nota" }, [
      "Cada bloco é uma rodada: bandeira, onde o piloto largou e o número da rodada. O selo",
      el("span", { class: "pe-legenda-acerto" }, ["N"]),
      " conta quantos jogadores cravaram a posição. Em cinza, quem nunca foi o da rodada.",
    ]),
    ...especiais.map((r) =>
      el("p", { class: "aviso-pilotos-rodada" }, [
        el("strong", {}, [`⭐ R${r.round} · ${r.race}: ${r.nPilotos} pilotos da rodada`]),
        ` (${pilotosDaRodada(r).join(" e ")}) — cada um conta como uma escolha e vale ${bp} pt pela posição exata.`,
      ])
    ),
    peGradeEquipes(porPiloto),
  ]);

  // Como os jogadores pontuaram
  const ordenados = [...jogadores.values()].sort(
    (a, b) => b.pontos - a.pontos || a.id.localeCompare(b.id)
  );
  const pontuaram = ordenados.filter((j) => j.acertos.length);
  const zerados = ordenados.filter((j) => !j.acertos.length);
  const semAcerto = rodadas.filter((r) => !r.acertos.length).length;
  const maisAcertada = rodadas
    .filter((r) => r.acertos.length)
    .sort((a, b) => b.acertos.length - a.acertos.length || a.round - b.round)[0];
  const pilotosAcertados = new Set(pontuaram.flatMap((j) => j.acertos.map((a) => a.rodada.bonus_driver)));

  const frases = [
    el("p", {}, [
      "Foram ",
      el("strong", {}, [`${totalAcertos} ${totalAcertos === 1 ? "acerto" : "acertos"}`]),
      ` em ${totalPalpites} palpites (${pePercentual(totalAcertos, totalPalpites)}), `,
      `de ${pontuaram.length} ${pontuaram.length === 1 ? "jogador" : "jogadores"}`,
      pilotosAcertados.size ? ` em ${pilotosAcertados.size} ${pilotosAcertados.size === 1 ? "piloto" : "pilotos"}` : "",
      `. Cada acerto vale ${bp} ${bp === 1 ? "ponto" : "pontos"}.`,
    ]),
  ];
  if (pontuaram.length) {
    const lider = pontuaram.filter((j) => j.pontos === pontuaram[0].pontos);
    frases.push(
      el("p", {}, [
        lider.length > 1 ? "Mais acertos: " : "Quem mais acertou: ",
        el("strong", {}, [lider.map((j) => j.name).join(", ")]),
        ` (${lider[0].acertos.length}).`,
        semAcerto
          ? ` Em ${semAcerto} de ${rodadas.length} ${especiais.length ? "escolhas" : "rodadas"} ninguém cravou.`
          : ` ${especiais.length ? "Toda escolha" : "Toda rodada"} teve pelo menos um acerto.`,
      ])
    );
  }
  if (maisAcertada && maisAcertada.acertos.length > 1) {
    frases.push(
      el("p", {}, [
        "Rodada mais certeira: ",
        el("strong", {}, [`R${maisAcertada.round} ${maisAcertada.race}`]),
        ` — ${maisAcertada.bonus_driver} em ${maisAcertada.realPos ? `P${maisAcertada.realPos}` : "?"}, `,
        `${maisAcertada.acertos.length} de ${maisAcertada.palpites} cravaram.`,
      ])
    );
  }

  const cardsJogadores = el(
    "div",
    { class: "pe-jogadores" },
    pontuaram.map((j) =>
      el("div", { class: "pe-jogador" }, [
        el("div", { class: "pe-jogador__topo" }, [
          el("span", { class: "pe-jogador__nome" }, [j.name]),
          el("span", { class: "ponto-badge ponto-2" }, [`+${j.pontos}`]),
        ]),
        el("div", { class: "pe-jogador__meta" }, [
          `${j.acertos.length} de ${j.palpites} palpites (${pePercentual(j.acertos.length, j.palpites)})`,
          j.trave ? ` · ${j.trave} na trave (±1)` : "",
        ]),
        el(
          "div",
          { class: "pe-jogador__acertos" },
          j.acertos.map(({ rodada, pos }) =>
            ligarDicaHall(
              el("span", { class: "pe-acerto", style: `--cor-equipe:${corPiloto(rodada.bonus_driver)}` }, [
                peBandeira(rodada),
                el("strong", {}, [rodada.bonus_driver]),
                el("span", {}, [`P${pos}`]),
              ]),
              `R${rodada.round} · ${rodada.race}\n${j.name} cravou ${rodada.bonus_driver} em P${pos}`
            )
          )
        ),
      ])
    )
  );

  const cardJogadores = el("div", { class: "pe-card" }, [
    el("h3", { class: "temporada-grafico-titulo" }, ["Como os jogadores pontuaram"]),
    el("div", { class: "pe-texto" }, frases),
    pontuaram.length ? cardsJogadores : null,
    zerados.length
      ? el("p", { class: "pe-zerados" }, [
          el("strong", {}, ["Sem acerto: "]),
          zerados
            .map((j) => `${j.name} (${j.palpites} ${j.palpites === 1 ? "palpite" : "palpites"}${j.trave ? `, ${j.trave} na trave` : ""})`)
            .join(" · "),
        ])
      : null,
    el("p", { class: "pe-card__nota" }, ["Na trave = errou a posição do piloto por um lugar."]),
  ]);

  container.replaceChildren(resumo, cardPilotos, cardJogadores);
}

// ---------- Abas ----------

// Chart.js não recupera bem de ser inicializado num canvas ainda escondido
// (0x0) — resize() sozinho não corrige. Por isso cada gráfico da Temporada só é
// criado na primeira vez que a sua sub-aba fica visível: "Posição no ranking" em
// Corridas, "Pontuação por corrida" em Palpites.
function garantirGraficosTemporada() {
  if (!standingsParaTemporada) return;
  if (document.getElementById("secao-ranking").hidden) return;
  if (!dadosTemporada) renderTemporada(standingsParaTemporada);
  const { labels, datasetsAcumulado, datasetsPorRodada } = dadosTemporada;

  if (!document.getElementById("subsecao-ranking-corridas").hidden) {
    if (graficoTemporadaAcumulado) {
      graficoTemporadaAcumulado.resize();
    } else {
      graficoTemporadaAcumulado = criarGraficoTemporada(
        "temporada-grafico-acumulado", labels, datasetsAcumulado, standingsParaTemporada, "Pontos acumulados", "acumulado"
      );
      aplicarDesligadosTemporada(graficoTemporadaAcumulado, "acumulado");
      if (modoGraficoAcumulado !== "pontos") aplicarModoAcumulado(modoGraficoAcumulado);
    }
  }
  if (!document.getElementById("subsecao-ranking-palpites").hidden) {
    if (graficoTemporadaPorRodada) {
      graficoTemporadaPorRodada.resize();
    } else {
      graficoTemporadaPorRodada = criarGraficoTemporada(
        "temporada-grafico", labels, datasetsPorRodada, standingsParaTemporada, "Pontos na rodada", "rodada"
      );
      aplicarDesligadosTemporada(graficoTemporadaPorRodada, "rodada");
    }
  }
}

// Mesmo problema de layout do Chart.js descrito acima: o gráfico de rendimento
// só é criado quando a sub-aba Rendimento fica de fato visível.
function garantirGraficoRendimento() {
  if (rendimentoModo === "piloto" && rendimentoEstado && rendimentoEstado.linhas.length) {
    if (graficoRendimento) graficoRendimento.resize();
    else renderGraficoRendimento(rendimentoEstado.linhas, rendimentoEstado.ids, rendimentoEstado.bets);
  }
  if (rendimentoModo === "jogador" && rendimentoPorJogadorEstado && rendimentoPorJogadorEstado.linhas.length) {
    if (graficoRendimentoPorJogador) graficoRendimentoPorJogador.resize();
    else
      renderGraficoRendimentoPorJogador(
        rendimentoPorJogadorEstado.linhas,
        rendimentoPorJogadorEstado.codigos,
        rendimentoPorJogadorEstado.bets
      );
  }
}

function configurarAbas() {
  const botoes = document.querySelectorAll("button.aba");
  const secoes = {
    ranking: document.getElementById("secao-ranking"),
    palpites: document.getElementById("secao-palpites"),
    pilotos: document.getElementById("secao-pilotos"),
    hall: document.getElementById("secao-hall"),
  };
  botoes.forEach((botao) => {
    botao.addEventListener("click", () => {
      botoes.forEach((b) => b.setAttribute("aria-selected", "false"));
      botao.setAttribute("aria-selected", "true");
      for (const [nome, secao] of Object.entries(secoes)) {
        secao.hidden = nome !== botao.dataset.aba;
      }
      const subabaRanking = document.querySelector("#secao-ranking button.subaba[aria-selected=\"true\"]");
      if (botao.dataset.aba === "ranking" && subabaRanking && ["corridas", "palpites"].includes(subabaRanking.dataset.subaba)) {
        garantirGraficosTemporada();
      }
      const subabaPalpites = document.querySelector("#secao-palpites button.subaba[aria-selected=\"true\"]");
      if (botao.dataset.aba === "palpites" && subabaPalpites && subabaPalpites.dataset.subaba === "rendimento") {
        garantirGraficoRendimento();
      }
    });
  });
}

function configurarSubAbas() {
  const botoes = document.querySelectorAll("#secao-palpites button.subaba");
  const secoes = {
    preferencia: document.getElementById("subsecao-preferencia"),
    rendimento: document.getElementById("subsecao-rendimento"),
  };
  botoes.forEach((botao) => {
    botao.addEventListener("click", () => {
      botoes.forEach((b) => b.setAttribute("aria-selected", "false"));
      botao.setAttribute("aria-selected", "true");
      for (const [nome, secao] of Object.entries(secoes)) {
        secao.hidden = nome !== botao.dataset.subaba;
      }
      if (botao.dataset.subaba === "rendimento") {
        garantirGraficoRendimento();
      }
    });
  });
}

function configurarSubAbasRanking() {
  const botoes = document.querySelectorAll("#secao-ranking button.subaba");
  const secoes = {
    geral: document.getElementById("subsecao-ranking-geral"),
    palpites: document.getElementById("subsecao-ranking-palpites"),
    corridas: document.getElementById("subsecao-ranking-corridas"),
    pontoextra: document.getElementById("subsecao-ranking-pontoextra"),
    simulador: document.getElementById("subsecao-ranking-simulador"),
    regras: document.getElementById("subsecao-ranking-regras"),
  };
  botoes.forEach((botao) => {
    botao.addEventListener("click", () => {
      botoes.forEach((b) => b.setAttribute("aria-selected", "false"));
      botao.setAttribute("aria-selected", "true");
      for (const [nome, secao] of Object.entries(secoes)) {
        secao.hidden = nome !== botao.dataset.subaba;
      }
      if (botao.dataset.subaba === "corridas" || botao.dataset.subaba === "palpites") {
        garantirGraficosTemporada();
      }
    });
  });
}

// ---------- Tema claro/escuro ----------

// Guardadas para re-renderizar os gráficos (canvas/SVG leem a cor do tema na
// hora do desenho — CSS puro se atualiza sozinho, Chart.js e o SVG não).
let resultsGlobais = null;

function temaEfetivo() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function sincronizarSwitchTema() {
  const efetivo = temaEfetivo();
  document.querySelectorAll("#tema-switch .tema-switch__btn").forEach((botao) => {
    const ativo = botao.dataset.tema === efetivo;
    botao.classList.toggle("tema-switch__btn--ativo", ativo);
    botao.setAttribute("aria-pressed", ativo ? "true" : "false");
  });
}

// Redesenha o que não reage sozinho à troca de tema.
function rerenderizarGraficos() {
  if (resultsGlobais) renderPilotos(resultsGlobais);
  rerenderizarAnalise();

  // Chart.js: destrói tudo; recria já o que está visível, o resto volta pela
  // inicialização preguiçosa das abas (garantir*), agora com a cor nova.
  [
    graficoTemporadaAcumulado,
    graficoTemporadaPorRodada,
    graficoRendimento,
    graficoRendimentoPorJogador,
  ].forEach((c) => c && c.destroy());
  graficoTemporadaAcumulado = null;
  graficoTemporadaPorRodada = null;
  graficoRendimento = null;
  graficoRendimentoPorJogador = null;
  dadosTemporada = null;

  garantirGraficosTemporada();
  if (rendimentoEstado) renderRendimento(rendimentoEstado.ids, rendimentoEstado.bets);
  if (rendimentoPorJogadorEstado) {
    renderRendimentoPorJogador(rendimentoPorJogadorEstado.codigos, rendimentoPorJogadorEstado.bets);
  }
}

function aplicarTema(tema) {
  document.documentElement.setAttribute("data-theme", tema);
  try {
    localStorage.setItem("tema", tema);
  } catch (e) {
    /* modo privado / storage bloqueado — segue sem persistir */
  }
  sincronizarSwitchTema();
  rerenderizarGraficos();
}

function configurarTema() {
  sincronizarSwitchTema();
  document.querySelectorAll("#tema-switch .tema-switch__btn").forEach((botao) => {
    botao.addEventListener("click", () => aplicarTema(botao.dataset.tema));
  });
  // Sem escolha explícita, acompanha a mudança de tema do sistema.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!document.documentElement.getAttribute("data-theme")) {
      sincronizarSwitchTema();
      rerenderizarGraficos();
    }
  });
}

// Regras de pontuação (bloco em Ranking/Geral) montadas a partir de FORMATO —
// o texto muda por temporada (top5 vs top6, com/sem piloto da rodada, etc.).
function renderRegras(standings) {
  const ul = document.getElementById("regras-lista");
  if (!ul) return;
  const n = FORMATO.top_n;
  const bp = FORMATO.bonus_points;
  const itens = [
    el("li", {}, [
      el("strong", {}, [`Top${n}`]),
      ` (máx. ${n * 2} pts): cada piloto apostado vale 2 pts na posição exata, ` +
        `1 pt se estiver no top${n} real em outra posição, 0 pt se estiver fora do top${n} real.`,
    ]),
  ];
  if (FORMATO.bonus) {
    itens.push(
      el("li", {}, [
        el("strong", {}, ["Piloto da rodada"]),
        ` (máx. ${bp} pt${bp > 1 ? "s" : ""}): ${bp} pt${bp > 1 ? "s" : ""} por acertar a ` +
          `posição exata dele no grid inteiro; 0 pt caso contrário.`,
      ]),
      el("li", {}, [
        el("strong", {}, ["Total por corrida:"]),
        ` máximo ${FORMATO.max_points} pts (${n * 2} do top${n} + ${bp} do piloto da rodada).`,
      ])
    );
    // Rodadas especiais com mais de um piloto da rodada (Interlagos 2026).
    for (const r of (standings?.rounds || []).filter((x) => pilotosDaRodada(x).length > 1)) {
      const pilotos = pilotosDaRodada(r);
      itens.push(
        el("li", { class: "regras-lista__especial" }, [
          el("strong", {}, [`⭐ R${r.round} · ${r.race}:`]),
          ` ${pilotos.length} pilotos da rodada (${pilotos.join(" e ")}). Cada jogador chuta a ` +
            `posição de cada um (um P# por piloto, na ordem do cabeçalho); ${bp} pt por acerto ` +
            `em cada — máximo ${maxPontosRodada(r)} pts nessa corrida.`,
        ])
      );
    }
  } else {
    itens.push(
      el("li", {}, [el("strong", {}, ["Total por corrida:"]), ` máximo ${FORMATO.max_points} pts.`])
    );
  }
  if (FORMATO.compensation) {
    itens.push(
      el("li", {}, [
        el("strong", {}, ["Pontuação mínima:"]),
        " quem não aposta numa rodada recebe a pontuação mínima daquela rodada " +
          "(1 a menos que a menor pontuação de quem apostou nela).",
      ])
    );
  }
  ul.replaceChildren(...itens);
}

// Ajusta os textos estáticos das legendas quando a temporada não é top6/2026.
function adaptarTextosEstaticos() {
  const n = FORMATO.top_n;
  const seletores = [
    ".hist-legenda",
    "#subsecao-preferencia .secao-intro",
    "#subsecao-preferencia .legenda-bloco",
    "#subsecao-rendimento .secao-intro",
  ];
  if (n !== 6 || TEMPORADA !== "2026") {
    for (const sel of seletores) {
      document.querySelectorAll(sel).forEach((elm) => {
        elm.innerHTML = elm.innerHTML
          .replace(/top6/g, `top${n}`)
          .replace(/P1[–-]P6/g, `P1–P${n}`)
          .replace(/qualis de 2026/g, `qualis de ${TEMPORADA}`);
      });
    }
  }
  const legBonus = document.getElementById("hist-legenda-bonus");
  if (legBonus) legBonus.hidden = !FORMATO.bonus;
  const rendBonus = document.getElementById("rendimento-intro-bonus");
  if (rendBonus) rendBonus.hidden = !FORMATO.bonus;
}

// Sub-aba "Regras" (só temporadas passadas): formato da temporada + esquema
// visual da regra 2/1/0 + decisões de cálculo (docs/data/regras.json).
function blocoRegra(titulo, ...filhos) {
  return el("section", { class: "regras-bloco" }, [el("h3", {}, [titulo]), ...filhos]);
}

function linhaEsquema(chip, texto, badge) {
  return el("div", { class: "regras-esquema__linha" }, [
    chip,
    el("span", { class: "regras-esquema__texto" }, [texto]),
    badge,
  ]);
}

function esquemaPontuacao() {
  const n = FORMATO.top_n;
  const linhas = [
    el("p", { class: "regras-esquema__intro" }, [
      "Exemplo: você apostou ",
      chipPiloto("HAM"),
      ` na posição P2 do seu top${n}.`,
    ]),
    linhaEsquema(chipPiloto("HAM"), "largou em P2 no quali → posição exata", badgePonto(2)),
    linhaEsquema(
      chipPiloto("HAM"),
      `largou em P5 → outra posição, mas dentro do top${n} real do quali`,
      badgePonto(1)
    ),
    linhaEsquema(chipPiloto("HAM"), `largou em P11 → fora do top${n} real`, badgePonto(0)),
  ];
  if (FORMATO.bonus) {
    linhas.push(
      el("p", { class: "regras-esquema__intro" }, [
        "Piloto da rodada (sorteado do grupo): ",
        chipPiloto("LEC"),
        ". Todos chutam a posição exata dele no grid inteiro. Você chutou P3.",
      ]),
      linhaEsquema(
        chipPiloto("LEC"),
        "largou exatamente em P3 → acerto",
        badgePonto(FORMATO.bonus_points, FORMATO.bonus_points)
      ),
      linhaEsquema(chipPiloto("LEC"), "largou em qualquer outra posição", badgePonto(0))
    );
  }
  return el("div", { class: "regras-esquema" }, linhas);
}

function renderRegrasHistorico(standings, entrada, regrasData) {
  const alvo = document.getElementById("regras-conteudo");
  if (!alvo) return;
  const n = FORMATO.top_n;
  const bp = FORMATO.bonus_points;
  const partes = [el("h2", {}, [`Regras da temporada ${TEMPORADA}`])];

  partes.push(
    blocoRegra(
      "Formato",
      el("ul", {}, [
        el("li", {}, [`Cada jogador aposta um top${n} (P1 a P${n}) em ordem.`]),
        FORMATO.bonus
          ? el("li", {}, [
              `Além do top${n}, um piloto sorteado pelo grupo é o "piloto da rodada": ` +
                `todos chutam a posição exata dele no grid inteiro, valendo ${bp} pt` +
                `${bp > 1 ? "s" : ""} no acerto.`,
            ])
          : el("li", {}, ["Não havia o palpite do piloto da rodada nesta temporada."]),
        el("li", {}, [`Máximo por corrida: ${FORMATO.max_points} pts.`]),
      ]),
      esquemaPontuacao()
    )
  );

  partes.push(
    blocoRegra(
      "Rodada sem palpite",
      FORMATO.compensation
        ? el("p", {}, [
            "Quem não aposta numa rodada recebe a pontuação mínima daquela rodada " +
              "(1 a menos que a menor pontuação de quem apostou nela). Esse valor entra " +
              "no total do ranking, mas não conta como rodada apostada — por isso a " +
              "média por corrida não considera essas rodadas.",
          ])
        : el("p", {}, [
            "Não havia pontuação mínima nesta temporada: quem faltava uma rodada " +
              "simplesmente não pontuava nela.",
          ])
    )
  );

  partes.push(
    blocoRegra(
      "Desempate",
      FORMATO.tiebreak === "media" || TEMPORADA === "2021"
        ? el("p", {}, [
            "Por média de pontos por rodada — foi assim que o grupo separou Ferrari e " +
              "Vinícius, os dois com 96 pts em 2021.",
          ])
        : el("p", {}, [
            "A ordem final segue a classificação que o grupo publicou no WhatsApp no " +
              "fim da temporada (o critério de desempate do grupo nunca foi escrito).",
          ])
    )
  );

  partes.push(
    blocoRegra(
      "Pontuação",
      el("p", {}, [
        "Vale o placar que o grupo publicou no WhatsApp — é o registro oficial da " +
          "temporada. A média por corrida é esse total oficial dividido pelas rodadas jogadas.",
      ])
    )
  );

  if (entrada && (entrada.faltando || []).length) {
    partes.push(
      blocoRegra(
        "Cobertura",
        el("p", {}, ["O que falta nos dados desta temporada:"]),
        el(
          "ul",
          {},
          entrada.faltando.map((f) => el("li", {}, [f]))
        )
      )
    );
  }

  const notas = (regrasData && regrasData.por_ano && regrasData.por_ano[TEMPORADA]) || [];
  if (notas.length) {
    partes.push(
      blocoRegra(
        "Decisões desta temporada",
        el(
          "ul",
          {},
          notas.map((t) => el("li", {}, [t]))
        )
      )
    );
  }

  const comuns = (regrasData && regrasData.comum) || [];
  if (comuns.length) {
    partes.push(
      blocoRegra(
        "Regras gerais (todos os anos)",
        el(
          "ul",
          {},
          comuns.map((t) => el("li", {}, [t]))
        )
      )
    );
  }

  alvo.replaceChildren(...partes);
}

// Título / badge / botão voltar / faixa de avisos + esconde o Simulador.
function aplicarModoHistorico() {
  const titulo = document.getElementById("topo-titulo");
  const badge = document.getElementById("hist-badge");
  if (titulo && titulo.firstChild) titulo.firstChild.textContent = `🏁 Bolão F1 ${TEMPORADA} `;
  document.title = `Bolão F1 ${TEMPORADA}`;
  if (badge) badge.hidden = !MODO_HISTORICO;
  const gazeta = document.getElementById("btn-gazeta");
  if (gazeta) {
    gazeta.hidden = !GAZETAS[TEMPORADA];
    if (GAZETAS[TEMPORADA]) gazeta.href = GAZETAS[TEMPORADA];
  }

  if (MODO_HISTORICO) mostrarVoltar("?menu", "Menu");

  const avisos = document.getElementById("hist-avisos");
  const entrada = entradaTemporada();
  if (avisos && MODO_HISTORICO && entrada && entrada.parcial && (entrada.faltando || []).length) {
    avisos.replaceChildren(
      el("strong", {}, ["Temporada com dados incompletos:"]),
      el(
        "ul",
        {},
        entrada.faltando.map((f) => el("li", {}, [f]))
      )
    );
    avisos.hidden = false;
  } else if (avisos) {
    avisos.hidden = true;
  }

  if (MODO_HISTORICO) {
    const btnSim = document.querySelector('#secao-ranking button.subaba[data-subaba="simulador"]');
    const secSim = document.getElementById("subsecao-ranking-simulador");
    if (btnSim) btnSim.hidden = true;
    if (secSim) secSim.hidden = true;
    if (btnSim && btnSim.getAttribute("aria-selected") === "true") {
      const geral = document.querySelector('#secao-ranking button.subaba[data-subaba="geral"]');
      if (geral) geral.click();
    }

    // Sub-aba "Regras" (só nas temporadas passadas). O bloco resumido de regras
    // que fica na sub-aba Geral vira redundante — some.
    const btnRegras = document.querySelector('#secao-ranking button.subaba[data-subaba="regras"]');
    if (btnRegras) btnRegras.hidden = false;
    const regrasGeral = document.querySelector("#subsecao-ranking-geral .regras-pontuacao");
    if (regrasGeral) regrasGeral.hidden = true;
  }
}

// Card "Pontuação da corrida" (Ranking/Geral): ícone ao lado do título oculta ou
// exibe o conteúdo. Começa oculto nas temporadas passadas (leitura corrida a
// corrida importa menos num ano fechado) e aberto na atual.
function configurarRecolherCorrida() {
  const botao = document.getElementById("btn-recolher-corrida");
  const partes = [
    document.getElementById("corrida-detalhe-acoes"),
    document.getElementById("corrida-detalhe-tabela-wrap"),
  ].filter(Boolean);
  if (!botao) return;
  const card = botao.closest(".corrida-detalhe-card");
  const aplicar = (aberto) => {
    partes.forEach((p) => (p.hidden = !aberto));
    if (card) card.classList.toggle("corrida-detalhe-card--recolhido", !aberto);
    botao.setAttribute("aria-expanded", aberto ? "true" : "false");
    const rotulo = aberto ? "Ocultar card" : "Exibir card";
    botao.setAttribute("aria-label", rotulo);
    botao.title = rotulo;
  };
  aplicar(!MODO_HISTORICO);
  botao.addEventListener("click", () => aplicar(botao.getAttribute("aria-expanded") !== "true"));
}

// Card "Explore a temporada" (Ranking/Geral): cada chamada abre a aba/sub-aba
// indicada em data-ir-aba/data-ir-subaba. Chamada cujo destino está escondido
// nesta temporada (Simulador nas passadas, Regras na atual) some junto.
function configurarChamadas() {
  document.querySelectorAll(".chamadas-card .chamada").forEach((chamada) => {
    const { irAba, irSubaba } = chamada.dataset;
    const botaoAba = document.querySelector(`header .abas button.aba[data-aba="${irAba}"]`);
    const botaoSubaba = irSubaba
      ? document.querySelector(`#secao-${irAba} button.subaba[data-subaba="${irSubaba}"]`)
      : null;
    if (!botaoAba || botaoAba.hidden || (irSubaba && (!botaoSubaba || botaoSubaba.hidden))) {
      chamada.hidden = true;
      return;
    }
    chamada.addEventListener("click", () => {
      botaoAba.click();
      if (botaoSubaba) botaoSubaba.click();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

async function main() {
  configurarTema();
  configurarAbas();
  configurarSubAbas();
  configurarSubAbasRanking();
  configurarModoAcumulado();
  configurarIrPara();

  try {
    [SEASONS, EQUIPES] = await Promise.all([
      carregarJson("./data/seasons.json"),
      carregarJson("./data/equipes.json").catch(() => ({})),
    ]);

    // ?menu, ?jogadores, ?pilotos (docs/analise.js)
    const rotaAnalise = rotaAnalisePedida();
    if (rotaAnalise) {
      await ROTAS_ANALISE[rotaAnalise]();
      return;
    }

    const jogId = jogadorPedido();
    if (jogId) {
      const [hof, standingsPorAno] = await Promise.all([
        carregarJson("./data/hall_of_fame.json"),
        carregarTodasStandings(),
      ]);
      const universo = universoJogadores(standingsPorAno);
      const valido = universo.has(jogId) || construirRankingHall(hof).some((l) => l.id === jogId);
      if (!valido) {
        location.replace(location.pathname);
        return;
      }
      await renderPaginaJogador(jogId, hof, standingsPorAno, universo);
      return;
    }

    const pilId = pilotoPedido();
    if (pilId) {
      const resultsPorAno = await carregarTodosResults();
      const universoPil = universoPilotos(resultsPorAno);
      if (!universoPil.has(pilId)) {
        location.replace(location.pathname);
        return;
      }
      const betsPorAno = await carregarTodosBets();
      await renderPaginaPiloto(pilId, universoPil.get(pilId), resultsPorAno, betsPorAno);
      return;
    }

    const atual = String(SEASONS.atual);
    const anos = SEASONS.temporadas.map((t) => String(t.ano));
    const pedido = anoPedido();
    if (pedido && pedido !== atual && !anos.includes(pedido)) {
      location.replace(location.pathname);
      return;
    }
    if (pedido && pedido !== atual && anos.includes(pedido)) {
      TEMPORADA = pedido;
      MODO_HISTORICO = true;
    } else {
      TEMPORADA = atual;
    }

    const standings = await carregarJson(caminhoDados("standings"));
    FORMATO = standings.format || FORMATO;
    aplicarModoHistorico();
    // Sub-aba "Ponto extra" só existe em temporada com piloto da rodada.
    if (!FORMATO.bonus) {
      document.querySelector('#secao-ranking button.subaba[data-subaba="pontoextra"]').hidden = true;
    }
    configurarRecolherCorrida();
    configurarChamadas();
    renderRegras(standings);
    adaptarTextosEstaticos();
    renderRanking(standings);
    document.getElementById("ranking-status").textContent = "";
    standingsParaTemporada = standings;

    if (MODO_HISTORICO) {
      const regrasData = await carregarJson("./data/regras.json").catch(() => null);
      renderRegrasHistorico(standings, entradaTemporada(), regrasData);
    }

    document.getElementById("btn-copiar-ranking").addEventListener("click", (evento) => {
      copiarTexto(gerarTextoRanking(standings), evento.currentTarget);
    });

    const calendar = await carregarJson(caminhoDados("calendar"));
    calendarGlobal = calendar;
    renderCorridas(standings, calendar);
    renderTabelaCorridas(standings);
    if (!MODO_HISTORICO) renderSimulador(standings, calendar);

    const results = await carregarJson(caminhoDados("results"));
    const bets = await carregarJson(caminhoDados("bets"));
    resultsGlobais = results;

    renderPilotos(results);
    document.getElementById("pilotos-status").textContent = "";

    const roundsDetalhe = popularSelectCorridaDetalhe(standings);
    const selectCorridaDetalhe = document.getElementById("select-corrida-detalhe");
    selectCorridaDetalhe.addEventListener("change", () => {
      renderCorridaDetalhe(Number(selectCorridaDetalhe.value), standings, bets, results);
    });
    if (roundsDetalhe.length) {
      const ultimaRodada = roundsDetalhe[roundsDetalhe.length - 1];
      selectCorridaDetalhe.value = String(ultimaRodada.round);
      renderCorridaDetalhe(ultimaRodada.round, standings, bets, results);
    }

    document.getElementById("btn-copiar-corrida").addEventListener("click", (evento) => {
      copiarTexto(gerarTextoCorrida(Number(selectCorridaDetalhe.value), standings), evento.currentTarget);
    });

    histBets = bets;
    histStandings = standings;
    const jogadoresHist = popularHistJogadores(bets, standings);
    configurarHistAcoes();
    document.getElementById("palpites-status").textContent = "";

    // Começa sem ninguém selecionado (mesmo estado do "Limpar"): a matriz pede
    // para escolher um jogador.
    if (jogadoresHist.length) {
      histSelecionados = [];
      atualizarHist();
    }

    popularSelectComTodos("select-preferencia-jogador", bets);
    const selectPreferencia = document.getElementById("select-preferencia-jogador");
    selectPreferencia.addEventListener("change", () => {
      renderPreferenciaPiloto(selectPreferencia.value, bets, results);
    });
    renderPreferenciaPiloto("todos", bets, results);

    if (FORMATO.bonus) renderPontoExtra(standings, bets, results);

    rendimentoBets = bets;
    rendimentoJogadores = ordemJogadores(bets);
    rendimentoPilotos = [...coletarRendimento(bets, "todos").keys()].sort((a, b) => a.localeCompare(b));
    rendimentoSelJogadores = new Set(rendimentoJogadores.map((j) => j.player_id));
    rendimentoSelPilotos = new Set(rendimentoPilotos);
    popularRendimentoChips();
    configurarRendimento();
    atualizarRendimento();

    const [hof, standingsTodas] = await Promise.all([
      carregarJson("./data/hall_of_fame.json"),
      carregarTodasStandings(),
    ]);
    renderHallOfFame(hof, SEASONS, universoJogadores(standingsTodas), standingsTodas);
    document.getElementById("hall-status").textContent = "";

    if (location.hash === "#hall") {
      const abaHall = document.querySelector('header .abas button.aba[data-aba="hall"]');
      if (abaHall) abaHall.click();
    }
  } catch (erro) {
    console.error(erro);
    document.getElementById("ranking-status").textContent = "Erro ao carregar os dados do bolão.";
    document.getElementById("ranking-status").classList.add("erro");
    document.getElementById("palpites-status").textContent = "Erro ao carregar os dados do bolão.";
    document.getElementById("palpites-status").classList.add("erro");
    document.getElementById("hall-status").textContent = "Erro ao carregar os dados do bolão.";
    document.getElementById("hall-status").classList.add("erro");
    document.getElementById("pilotos-status").textContent = "Erro ao carregar os dados do bolão.";
    document.getElementById("pilotos-status").classList.add("erro");
  }
}

document.addEventListener("DOMContentLoaded", main);
