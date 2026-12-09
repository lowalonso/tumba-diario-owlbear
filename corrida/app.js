import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3";
import { ROTA, PONTOS, MAPA_PROP, K_MESA, kJog, CANAL_LOG, CANAL_TELAO, MODAL_ID, MAX_CORREDORES, MAX_JOGADORES, IMG_COMMONS, TIPOS, MONTARIAS, TRECHOS, PREMIOS } from "./dados.js?v=1.0.23";
import {
  d20, rolarDados, lerSala, runVazio, listaCorridas, corridaDef, montaria, calcular, chaveRun,
  avaliar, rolagemAuto, atributos, vagasJogadores, ESPECIES, IMG_PADRAO, casarImagens, desvCombate, motivoDesv, textoRolagem, alvosPerto, chances, odd, oddTxt, resultadoApostas,
} from "./logica.js?v=1.0.23";
import { rolarTeste, lerFicha, rolarNotacao } from "./dados3d.js?v=1.0.23";

const q = new URLSearchParams(location.search);
const TELAO = q.has("telao");
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sinal = (n) => (n > 0 ? `+${n}` : n < 0 ? `${n}` : "+0");

const st = {
  eu: { id: "local", nome: "Visitante", gm: false },
  meta: {},
  mesa: null,
  jog: {},
  ver: q.get("c") || null,
  verManual: !!q.get("c"),
  aba: "pista",
  modo: 0, // 0 normal, 1 vantagem, 2 desvantagem, 3 chicote
  confirmar: null,
  ataque: null, // mid do atacante escolhido
  festa: [],
  rendPendente: false,
  ocupado: false,
};

// ---------- gravação ----------
async function salvarMesa(fn) {
  const { mesa } = lerSala(await OBR.room.getMetadata());
  const r = fn(mesa);
  await OBR.room.setMetadata({ [K_MESA]: mesa });
  return r;
}
async function salvarEu(fn) {
  const meta = await OBR.room.getMetadata();
  const eu = structuredClone(meta[kJog(st.eu.id)] || { nome: st.eu.nome, mod: 0, esc: {}, r: {} });
  eu.esc ||= {}; eu.r ||= {};
  fn(eu);
  // guarda só as rolagens das corridas como estão agora (a sala tem pouco espaço)
  const { mesa } = lerSala(meta);
  const vivas = new Set(listaCorridas(mesa).map((d) => chaveRun(d.id, mesa.runs?.[d.id] || runVazio())));
  for (const k of Object.keys(eu.r)) if (!vivas.has(k)) delete eu.r[k];
  for (const k of Object.keys(eu.ap || {})) if (!vivas.has(k)) delete eu.ap[k];
  for (const k of Object.keys(eu.ini || {})) if (!vivas.has(k)) delete eu.ini[k];
  await OBR.room.setMetadata({ [kJog(st.eu.id)]: eu });
}
const run = (mesa, id) => (mesa.runs[id] ||= runVazio());

async function logar(entry) {
  const e = { player: st.eu.nome, character: "", avatar: "", at: Date.now(), corrida: true, ...entry };
  try { await OBR.broadcast.sendMessage(CANAL_LOG, e, { destination: "ALL" }); } catch { /* sem sala */ }
}

// ---------- ações dos jogadores ----------
async function montar(mid) {
  const def = corridaDef(st.mesa, verId());
  if (montaria(st.mesa, mid)?.cav) { OBR.notification?.show?.("Esse dinossauro já tem cavaleiro: escolha um sem cavaleiro.", "WARNING"); return; }
  if (!vagasJogadores(calcular(st.mesa, st.jog, def.id), st.eu.id).cabe) { OBR.notification?.show?.(`Esta prova já tem ${MAX_JOGADORES} jogadores.`, "WARNING"); return; }
  await soltarDesignacao(def.id);
  await salvarEu((eu) => { eu.esc[def.id] = [mid, Date.now()]; if (!eu.nome || eu.nome === "Jogador") eu.nome = st.eu.nome; });
  const mt = montaria(st.mesa, mid);
  logar({ kind: "use", character: nomeMeu(), label: `monta ${mt.nome} na ${def.nome}`, sub: `${mt.t.nome} · CD ${mt.t.cd}` });
}
// Se o mestre tinha posto este jogador numa montaria, a troca feita pelo próprio jogador desfaz isso.
async function soltarDesignacao(defId) {
  const r = st.mesa.runs?.[defId];
  if (!r?.dono || !Object.values(r.dono).includes(st.eu.id)) return;
  await salvarMesa((mesa) => { const rr = mesa.runs?.[defId]; for (const [k, v] of Object.entries(rr?.dono || {})) if (v === st.eu.id) delete rr.dono[k]; });
}
async function desmontar() {
  const def = corridaDef(st.mesa, verId());
  await soltarDesignacao(def.id);
  await salvarEu((eu) => { delete eu.esc[def.id]; });
}
const nomeMeu = () => st.jog[st.eu.id]?.nome || st.eu.nome;

async function rolarMeu() {
  if (st.ocupado) return;
  const calc = calcular(st.mesa, st.jog, verId());
  const c = calc.corredores.find((x) => x.pid === st.eu.id);
  const t = calc.run.t;
  if (!c || calc.run.est !== "corre" || calc.faseIni || !c.trechos[t]?.pendente) return;
  if (calc.vez && calc.vez.mid !== c.mid) { OBR.notification?.show?.(`Ainda não é sua vez: agora é ${calc.vez.nomeCav || calc.vez.mt.nome}.`, "WARNING"); return; }
  st.ocupado = true;
  try {
    render();
    const ch = st.modo === 3 ? 1 : 0;
    const pd = desvCombate(c, calc);
    const m = ch ? 0 : st.modo;
    const am = calc.run.aj?.[c.mid]?.[t]?.[1] || "";
    const a = (m === 1 || ch ? 1 : 0) + (am === "v" ? 1 : 0), dz = (m === 2 ? 1 : 0) + (am === "d" ? 1 : 0) + (pd ? 1 : 0);
    const efetivo = a && dz ? 0 : a ? 1 : dz ? 2 : 0;
    const bonus = c.mod + (calc.run.aj?.[c.mid]?.[t]?.[0] || 0);
    const { d } = await rolarTeste(efetivo, bonus);
    const roll = [d[0], d[1], m, c.mod, ch, pd, Date.now()];
    await salvarEu((eu) => { (eu.r[calc.rk] ||= {})[t] = roll; });
    const r = avaliar(roll, calc.run.aj?.[c.mid]?.[t], c.mt);
    await logar({
      character: c.nomeCav, label: `🏁 ${c.mt.nome}, trecho ${t + 1}: Adestrar Animais`,
      detail: textoRolagem(r).replace(/ = \d+ vs/, " vs"), total: r.total, nat: r.dado === 20 ? 20 : r.dado === 1 ? 1 : undefined,
      tela: { ico: c.mt.icone, img: c.mt.img, cor: c.mt.cor, quem: c.nomeCav, num: r.total, dado: r.dado, txt: textoRolagem(r), ok: r.res === "sucesso" ? 1 : 0 },
    });
    if (r.res === "louco") logar({ kind: "use", character: c.nomeCav, label: `perde o controle: ${c.mt.nome} enlouqueceu com o chicote e está fora da corrida!`, sub: "" });
    st.modo = 0;
  } finally { st.ocupado = false; }
}

// ---------- iniciativa e turnos ----------
const BONUS_INI_PNJ = 1;
const bonusIni = (c) => (c.pid ? +st.jog[c.pid]?.iniB || 0 : (c.mt.ini ?? BONUS_INI_PNJ));
function rolarIniTodos(mesa, id) {
  const calc = calcular(mesa, st.jog, id);
  const r = run(mesa, id);
  r.ini ||= {};
  for (const c of calc.correndo) if (c.foraEm == null) r.ini[c.mid] = [d20(), bonusIni(c), Date.now()];
}
async function rolarIniMeu() {
  if (st.ocupado) return;
  const calc = calcular(st.mesa, st.jog, verId());
  const c = calc.corredores.find((x) => x.pid === st.eu.id);
  if (!c || !calc.faseIni || c.ini) return;
  const b = +st.jog[st.eu.id]?.iniB || 0;
  st.ocupado = true;
  try {
    render();
    const r = await rolarNotacao(b ? `1d20${b > 0 ? "+" : ""}${b}` : "1d20");
    const d = r.d20 ?? (r.total - b);
    await salvarEu((eu) => { (eu.ini ||= {})[calc.rk] = [d, b, Date.now()]; });
    await logar({ character: c.nomeCav, label: `🏁 Iniciativa (${c.mt.nome})`, detail: `d20 ${d} ${sinal(b)}`, total: d + b, nat: d === 20 ? 20 : d === 1 ? 1 : undefined,
      tela: { ico: c.mt.icone, img: c.mt.img, cor: c.mt.cor, quem: c.nomeCav, num: d + b, dado: d, txt: `Iniciativa: d20 ${d} ${sinal(b)} = ${d + b}`, ok: 1 } });
  } finally { st.ocupado = false; }
}
async function iniPor(mid, total) {
  const id = verId();
  await salvarMesa((mesa) => {
    const calc = calcular(mesa, st.jog, id);
    const c = calc.corredores.find((x) => x.mid === mid);
    if (!c) return;
    const r = run(mesa, id);
    (r.ini ||= {})[mid] = total == null ? [d20(), bonusIni(c), Date.now()] : [total, 0, Date.now()];
  });
}
async function comecarTrechos() {
  const id = verId();
  await salvarMesa((mesa) => {
    const calc = calcular(mesa, st.jog, id);
    const r = run(mesa, id);
    r.ini ||= {};
    for (const c of calc.correndo) if (!c.ini && c.foraEm == null) r.ini[c.mid] = [d20(), bonusIni(c), Date.now()];
    delete r.fase;
  });
  const calc = calcular(lerSala(await OBR.room.getMetadata()).mesa, st.jog, id);
  await logar({ kind: "use", character: "🏁 Corrida", label: `— LARGADA! ${calc.def.nome}`, sub: `Ordem dos turnos: ${calc.ordemIni.map((c, i) => `${i + 1}. ${c.nomeCav || c.mt.nome} (${c.ini?.total ?? "—"})`).join(" · ")}` });
}
/** Faixa com a ordem dos turnos e de quem é a vez. */
function ordemTurnos(calc) {
  if (calc.run.est !== "corre") return "";
  const itens = calc.ordemIni.map((c, i) => {
    const fora = c.foraEm != null;
    const feito = !calc.faseIni && !fora && !c.trechos[calc.run.t]?.pendente;
    const cls = fora ? "fora" : calc.vez === c ? "vez" : feito ? "feito" : "";
    return `<span class="ot ${cls}" style="--cor:${c.mt.cor}" title="${esc(c.mt.nome)}">${calc.vez === c ? "▶ " : ""}${i + 1}. ${icone(c.mt)} ${esc(c.nomeCav || c.mt.nome)} <small>${c.ini ? c.ini.total : "?"}</small>${feito ? " ✓" : ""}</span>`;
  }).join("");
  const vez = calc.faseIni ? `🎲 Iniciativa: ${calc.pendIni.length ? `faltam ${calc.pendIni.map((c) => esc(c.nomeCav || c.mt.nome)).join(", ")}` : "todos rolaram, esperando o mestre começar"}`
    : calc.vez ? `Vez de <b>${esc(calc.vez.nomeCav || calc.vez.mt.nome)}</b> (${esc(calc.vez.mt.nome)}): ${calc.combate ? "atacar (se quiser) e depois " : ""}rolar Adestrar Animais` : "Todos jogaram neste trecho.";
  return `<div class="turnos"><p class="vez-t">${vez}</p><div class="ots">${itens}</div></div>`;
}
// NPC da vez rola sozinho (no navegador do mestre), a menos que tenha alvo para atacar
function vezAutomatica(calc) {
  if (!st.eu.gm || TELAO || !calc.vez || calc.vez.pid) return;
  const c = calc.vez, r = calc.run;
  const podeAtacar = calc.combate && r.atkT?.[c.mid] !== r.t && alvosPerto(calc, c).length;
  if (podeAtacar) return;
  const chave = `${calc.rk}:${r.t}:${c.mid}`;
  if (st.autoVez === chave) return;
  st.autoVez = chave;
  setTimeout(() => { const k = calcular(st.mesa, st.jog, verId()); if (k.vez?.mid === c.mid && k.rk === calc.rk && k.run.t === r.t) rolarPor(c.mid); }, 1200);
}

// ---------- ações do mestre ----------
function rolarFaltantes(mesa, id) {
  const calc = calcular(mesa, st.jog, id);
  const r = run(mesa, id);
  const nomes = [];
  for (const c of calc.pendentes) { (r.rol[c.mid] ||= {})[r.t] = rolagemAuto(c, calc, { npc: !c.pid }); if (c.pid) nomes.push(c.nomeCav); }
  return nomes;
}

async function largada() {
  const id = verId();
  // iniciativa de todos (jogadores e PNJs) rolada na hora: d20 + bônus de iniciativa do cavaleiro
  await salvarMesa((mesa) => { const r = run(mesa, id); r.est = "corre"; r.t = 0; delete r.fase; r.ini = {}; mesa.ativa = id; rolarIniTodos(mesa, id); });
  const calc = calcular(lerSala(await OBR.room.getMetadata()).mesa, st.jog, id);
  logar({ kind: "use", character: "🏁 Corrida", label: `— LARGADA! ${calc.def.nome}`, sub: `Iniciativa: ${calc.ordemIni.map((c, i) => `${i + 1}. ${c.nomeCav || c.mt.nome} ${c.ini ? `${c.ini.total} (d20 ${c.ini.d} ${sinal(c.ini.b)})` : "—"}`).join(" · ")}` });
  abrirTelao(true);
}

async function avancar() {
  const id = verId();
  let ausentes = [];
  const fim = await salvarMesa((mesa) => {
    const r = run(mesa, id);
    ausentes = rolarFaltantes(mesa, id);
    const n = corridaDef(mesa, id).trechos || 8;
    if (r.t >= n - 1) { r.est = "fim"; return true; }
    r.t += 1;
    return false;
  });
  // resumo para a mesa, com a corrida já gravada
  const { mesa } = lerSala(await OBR.room.getMetadata());
  const calc = calcular(mesa, st.jog, id);
  const feito = fim ? calc.n - 1 : calc.run.t - 1;
  const loucos = calc.correndo.filter((c) => c.trechos[feito]?.res === "louco").map((c) => `💥 ${c.mt.nome} enlouqueceu`);
  const top = calc.ordem.filter((c) => c.foraEm == null).slice(0, 3).map((c) => `${c.pos}º ${c.nomeCav} (${c.mt.nome}) ${c.total}`);
  await logar({ kind: "use", character: "🏁 Corrida", label: `— fim do trecho ${feito + 1} (${calc.nomes[feito]})`, sub: [...top, ...loucos, ausentes.length ? `rolado pelo mestre: ${ausentes.join(", ")}` : ""].filter(Boolean).join(" · ") });
  if (fim) {
    const premios = calc.def.premios || PREMIOS;
    const pod = calc.ordem.filter((c) => c.foraEm == null).slice(0, premios.length).map((c) => `${c.pos}º ${c.nomeCav} com ${c.mt.nome} (${c.total} pés)${premios[c.pos - 1] ? `: ${premios[c.pos - 1]} PO` : ""}`);
    await logar({ kind: "use", character: "🏆 Corrida", label: `— ${calc.def.nome} terminou!`, sub: pod.join(" · ") });
    const ap = resultadoApostas(calc, st.jog);
    registrarNoDiario(calc, ap).catch((e) => console.warn("[Corrida] diário", e));
    if (ap.length) await logar({ kind: "use", character: "🎲 Apostas", label: `— ${calc.def.nome}`, sub: ap.map((a) => a.recebe ? `${a.nome} recebe ${a.recebe} PO` : `${a.nome} perdeu ${a.apostado} PO`).join(" · ") });
  } else {
    await logar({ kind: "use", character: "🏁 Corrida", label: `— trecho ${calc.run.t + 1}: ${calc.nomes[calc.run.t]}`, sub: "Rolem Adestrar Animais!" });
  }
}

/** Guarda o resultado no Diário da Tumba (Firebase do projeto tumba-aniquilacao), se o diário estiver ligado na sala. */
async function registrarNoDiario(calc, ap) {
  const cfg = st.meta["com.lowalonso.tumba-diario/config"];
  if (!cfg?.firebase) return;
  const db = await import("../db.js");
  await db.conectar(cfg.firebase, cfg.campanha);
  const premios = calc.def.premios || PREMIOS;
  const linhas = calc.ordem.map((c) => `- ${c.foraEm != null ? "fora" : `${c.pos}º`} **${c.nomeCav}** com ${c.mt.nome}: ${c.total} pés${c.foraEm == null && premios[c.pos - 1] ? ` (${premios[c.pos - 1]} PO)` : ""}`);
  const apostas = ap.map((a) => `- ${a.nome}: apostou ${a.apostado} PO, ${a.recebe ? `recebeu ${a.recebe} PO` : "perdeu"}`);
  const texto = [`## Resultado`, ...linhas, ...(apostas.length ? ["", "## Apostas", ...apostas] : [])].join("\n");
  await db.criar("diario", { tipo: "nota", titulo: `🏁 ${calc.def.nome}: vitória de ${calc.ordem[0]?.nomeCav || "?"}`, texto, sessao: null, dia: Number(cfg.dia) || null, fixado: false }, "Corrida de Dinossauros");
  OBR.notification.show("Resultado da corrida guardado no Diário da Tumba.", "SUCCESS");
}

async function voltarTrecho() {
  const id = verId();
  await salvarMesa((mesa) => { const r = run(mesa, id); if (r.est === "fim") r.est = "corre"; else if (r.t > 0) r.t -= 1; });
}
async function reiniciar() {
  const id = verId();
  await salvarMesa((mesa) => { const old = run(mesa, id); mesa.runs[id] = { ...runVazio((old.n || 1) + 1), dono: old.dono || {}, mod: old.mod || {} }; });
}

async function ajustar(mid, oq) {
  const id = verId();
  await salvarMesa((mesa) => {
    const r = run(mesa, id);
    const t = r.t;
    const a = (((r.aj[mid] ||= {})[t]) ||= [0, "", 0]);
    if (oq === "+5") a[0] += 5;
    else if (oq === "-5") a[0] -= 5;
    else if (oq === "0") a[0] = 0;
    else if (oq === "v" || oq === "d") a[1] = a[1] === oq ? "" : oq;
    else if (oq === "anular") { a[2] = Date.now(); if (r.rol[mid]) delete r.rol[mid][t]; }
  });
}
async function rolarPor(mid) {
  const id = verId();
  await salvarMesa((mesa) => {
    const calc = calcular(mesa, st.jog, id);
    const c = calc.corredores.find((x) => x.mid === mid);
    const r = run(mesa, id);
    if (c && c.trechos[r.t]?.pendente) (r.rol[mid] ||= {})[r.t] = rolagemAuto(c, calc, { npc: !c.pid });
  });
  const calc = calcular(lerSala(await OBR.room.getMetadata()).mesa, st.jog, id);
  const c = calc.corredores.find((x) => x.mid === mid);
  const tr = c?.trechos[calc.run.t];
  if (tr && !tr.pendente) logar({ character: c.nomeCav, label: `🏁 ${c.mt.nome}, trecho ${calc.run.t + 1} (rolado pelo mestre)`, detail: textoRolagem(tr).replace(/ = \d+ vs/, " vs"), total: tr.total });
}
async function tirar(mid) {
  const id = verId();
  await salvarMesa((mesa) => { const r = run(mesa, id); if (mid in r.fora) delete r.fora[mid]; else r.fora[mid] = r.est === "prep" ? 0 : r.t; });
}
async function mudarPV(mid, dv) {
  const id = verId();
  await salvarMesa((mesa) => {
    const r = run(mesa, id);
    const mt = montaria(mesa, mid);
    r.pv[mid] = Math.max(0, Math.min(mt.t.pv, (r.pv[mid] ?? mt.t.pv) + dv));
  });
}
async function atacar(de, alvo) {
  if (st.ocupado) return;
  const id = verId();
  const calc = calcular(st.mesa, st.jog, id);
  const A = calc.corredores.find((c) => c.mid === de), B = calc.corredores.find((c) => c.mid === alvo);
  if (!A || !B) return;
  st.ocupado = true; st.ataque = null; render();
  try {
    const atq = await rolarNotacao(`1d20+${A.mt.t.atk}`);
    const nat = atq.d20 ?? atq.total - A.mt.t.atk;
    const critico = nat === 20;
    const acertou = critico || (nat !== 1 && atq.total >= B.mt.t.ca);
    let dano = 0, danoTxt = "";
    if (acertou) {
      const notacao = critico ? A.mt.t.dano.replace(/^(\d+)d/, (_, q) => `${q * 2}d`) : A.mt.t.dano;
      const d = await rolarNotacao(notacao);
      dano = d.total; danoTxt = `${notacao}: ${d.txt}`;
    }
    let pvFinal = B.pv;
    await salvarMesa((mesa) => {
      const r = run(mesa, id);
      (r.atkT ||= {})[de] = r.t;
      const mt = montaria(mesa, alvo);
      if (acertou) (r.hit ||= {})[alvo] = r.t;
      if (acertou) r.pv[alvo] = pvFinal = Math.max(0, (r.pv[alvo] ?? mt.t.pv) - dano);
      r.ult = { de, alvo, nat, tot: atq.total, ca: B.mt.t.ca, ok: acertou ? (critico ? 2 : 1) : 0, dano, pv: pvFinal, max: B.pvMax, t: r.t, at: Date.now() };
    });
    const quem = A.nomeCav ? `${A.nomeCav} (${A.mt.nome})` : A.mt.nome;
    logar({ tela: { ico: A.mt.icone, img: A.mt.img, cor: A.mt.cor, quem: `${A.mt.nome} ⚔ ${B.mt.nome}`, num: acertou ? dano : atq.total, dado: nat, txt: acertou ? `${atq.total} vs CA ${B.mt.t.ca}: ${critico ? "CRÍTICO" : "ACERTOU"}, −${dano} PV (${B.mt.nome}: ${pvFinal}/${B.pvMax})` : `${atq.total} vs CA ${B.mt.t.ca}: ERROU`, ok: acertou ? 1 : 0 },
      kind: "resultado", res: acertou ? (critico ? "critico" : "acerto") : "erro", character: quem, label: `${A.mt.t.arma} em ${B.mt.nome}`,
      sub: acertou ? `ataque ${atq.total} vs CA ${B.mt.t.ca} · ${danoTxt} · ${B.mt.nome} fica com ${pvFinal}/${B.pvMax} PV e rola com desvantagem no próximo trecho` : `ataque ${atq.total} (${atq.txt}) vs CA ${B.mt.t.ca}`, total: acertou ? dano : atq.total });
  } finally { st.ocupado = false; }
}
function cartaoAtaque(calc) {
  const u = calc.run.ult;
  if (!u || !calc.combate || u.t !== calc.run.t || Date.now() - u.at > 10 * 60000) return "";
  const A = calc.corredores.find((c) => c.mid === u.de), B = calc.corredores.find((c) => c.mid === u.alvo);
  if (!A || !B) return "";
  const res = u.ok === 2 ? "CRÍTICO!" : u.ok ? "ACERTOU" : "ERROU";
  return `<section class="card ataque ${u.ok ? "ok" : "erro"}"><div class="atq-l">${icone(A.mt)} <b>${esc(A.mt.nome)}</b> <span>${esc(A.mt.t.arma)} em</span> ${icone(B.mt)} <b>${esc(B.mt.nome)}</b></div>
    <div class="atq-r"><span class="dado">🎲 ${u.nat}</span> <span>${sinal(A.mt.t.atk)} = <b>${u.tot}</b> vs CA ${u.ca}</span> <b class="veredito">${res}</b>${u.ok ? ` <span class="dano">−${u.dano} PV</span>` : ""}</div>
    ${u.ok ? `<div class="barra"><i style="width:${Math.round((u.pv / u.max) * 100)}%"></i><span>${esc(B.mt.nome)}: ${u.pv}/${u.max} PV · desvantagem no próximo trecho</span></div>` : ""}</section>`;
}
async function alternarAtaques() {
  const id = verId();
  await salvarMesa((mesa) => { const r = run(mesa, id); r.atq = !r.atq; });
}
async function apostar(mid, valor, o) {
  const calc = calcular(st.mesa, st.jog, verId());
  if (calc.run.est !== "prep" || !(valor > 0)) return;
  await salvarEu((eu) => { ((eu.ap ||= {})[calc.rk] ||= []).push([mid, valor, o]); });
  const mt = montaria(st.mesa, mid);
  logar({ kind: "use", character: nomeMeu(), label: `aposta ${valor} PO em ${mt.nome} (${oddTxt(o)})`, sub: `${calc.def.nome} · tire do seu cartão de Moedas` });
}
async function cancelarAposta(i) {
  const calc = calcular(st.mesa, st.jog, verId());
  if (calc.run.est !== "prep") return;
  await salvarEu((eu) => { eu.ap?.[calc.rk]?.splice(i, 1); });
}

async function designar(mid, valor) {
  const id = verId();
  await salvarMesa((mesa) => {
    const r = run(mesa, id);
    if (valor === "auto") delete r.dono[mid];
    else r.dono[mid] = valor === "ninguem" ? "" : valor;
  });
}
async function modPNJ(mid, v) {
  const id = verId();
  await salvarMesa((mesa) => { run(mesa, id).mod[mid] = +v || 0; });
}

function abrirTelao(todos) {
  const id = verId();
  if (todos && st.eu.gm) OBR.broadcast.sendMessage(CANAL_TELAO, { abrir: true, c: id }, { destination: "ALL" }).catch(() => {});
  else OBR.broadcast.sendMessage(CANAL_TELAO, { abrir: true, c: id }, { destination: "LOCAL" }).catch(() => {});
}

// ---------- corridas novas ----------
async function criarCorrida(form) {
  const fd = new FormData(form);
  const nome = String(fd.get("nome") || "").trim() || "Corrida nova";
  const trechos = Math.max(1, Math.min(12, +fd.get("trechos") || 8));
  const livre = fd.get("livre") === "on";
  const montarias = fd.getAll("m").map(String);
  const novaNome = String(fd.get("nm_nome") || "").trim();
  const id = `c${Date.now().toString(36)}`;
  await salvarMesa((mesa) => {
    if (novaNome) {
      const mid = `m${Date.now().toString(36)}`;
      mesa.montExtra[mid] = { nome: novaNome, tipo: String(fd.get("nm_tipo") || "outro"), cav: String(fd.get("nm_cav") || "").trim(), mod: +fd.get("nm_mod") || 0, cor: `hsl(${Math.floor(Math.random() * 360)} 60% 55%)` };
      montarias.push(mid);
    }
    mesa.extra.push({ id, nome, livre, montarias: montarias.slice(0, MAX_CORREDORES), trechos, premios: PREMIOS, desc: "Criada pelo mestre." });
  });
  st.ver = id; st.verManual = true; st.aba = "pista";
}
async function apagarCorrida(id) {
  await salvarMesa((mesa) => {
    mesa.extra = mesa.extra.filter((c) => c.id !== id);
    delete mesa.runs[id];
    if (mesa.ativa === id) mesa.ativa = "quatro";
  });
  if (st.ver === id) { st.ver = null; st.verManual = false; }
}

// ---------- tela ----------
const verId = () => (st.verManual && st.ver ? st.ver : st.mesa?.ativa) || "quatro";
const icone = (mt, extra = "") => mt.img
  ? `<span class="ico foto ${extra}" style="--cor:${mt.cor || "#888"}"><img src="${esc(mt.img)}" alt="" loading="lazy"></span>`
  : `<span class="ico ${extra}" style="--cor:${mt.cor || "#888"}"><span class="emo">${mt.icone}</span></span>`;

// ---------- mapa do percurso ----------
const ROTA_XY = ROTA.map(([x, y]) => [x * MAPA_PROP, y]);
const ACC = ROTA_XY.reduce((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p[0] - ROTA_XY[i - 1][0], p[1] - ROTA_XY[i - 1][1]) : 0); return a; }, []);
function pontoEm(arc) {
  const L = ACC[ACC.length - 1];
  arc = Math.max(0, Math.min(L, arc));
  let i = ACC.findIndex((v) => v >= arc);
  if (i <= 0) return ROTA[0];
  const f = (arc - ACC[i - 1]) / (ACC[i] - ACC[i - 1] || 1);
  return [ROTA[i - 1][0] + (ROTA[i][0] - ROTA[i - 1][0]) * f, ROTA[i - 1][1] + (ROTA[i][1] - ROTA[i - 1][1]) * f];
}
function posMapa(total, calc) {
  const passo = calc.comprimento / calc.n;
  const legs = Math.max(0, Math.min(calc.n, total / passo));
  if (calc.n === 8) {
    const anc = [0, ...PONTOS.slice(0, 7).map((i) => ACC[i]), ACC[ACC.length - 1]];
    const k = Math.min(7, Math.floor(legs));
    return pontoEm(anc[k] + (anc[k + 1] - anc[k]) * (legs - k));
  }
  return pontoEm((ACC[ACC.length - 1] * legs) / calc.n);
}
function mapa(calc, grande = false) {
  const url = st.mesa.mapa;
  const pts = ROTA.map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`).join(" ");
  // trecho atual destacado na rota
  let seg = "";
  if (calc.run.est === "corre" && calc.n === 8) {
    const anc = [0, ...PONTOS.slice(0, 7), ROTA.length - 1];
    seg = ROTA.slice(anc[calc.run.t], anc[calc.run.t + 1] + 1).map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`).join(" ");
  }
  const pontos = calc.n === 8 ? PONTOS.map((i, k) => `<span class="cp${calc.run.est === "corre" && calc.run.t === k ? " atual" : ""}" style="left:${ROTA[i][0] * 100}%;top:${ROTA[i][1] * 100}%" title="${esc(calc.nomes[k])}">${k + 1}</span>`).join("") : "";
  // espalha os ícones que caem quase no mesmo ponto (espiral em volta do ponto real)
  const postos = [];
  const raio = grande ? 0.05 : 0.065;
  const quem = calc.correndo.map((c) => {
    const [bx, by] = posMapa(c.total, calc);
    let x = bx, y = by;
    for (let k = 0; k < 40; k++) {
      const ang = k * 2.4, rr = k ? raio * 0.75 * Math.sqrt(k) : 0;
      x = bx + (Math.cos(ang) * rr) / MAPA_PROP; y = by + Math.sin(ang) * rr;
      if (postos.every(([px, py]) => Math.hypot((px - x) * MAPA_PROP, py - y) >= raio)) break;
    }
    postos.push([x, y]);
    const fora = c.foraEm != null;
    return `<div class="mc${fora ? " fora" : ""}${c.pid === st.eu.id ? " eu" : ""}" style="left:${x * 100}%;top:${y * 100}%;--cor:${c.mt.cor}" title="${esc(c.nomeCav)} com ${esc(c.mt.nome)}: ${c.total} pés">${icone(c.mt)}${grande && c.pos && !fora ? `<em>${c.pos}</em>` : ""}</div>`;
  }).join("");
  const [sx, sy] = ROTA[0], [fx, fy] = ROTA[ROTA.length - 1];
  return `<div class="mapa${url ? "" : " sem"}${grande ? " grande" : ""}" style="${url ? `background-image:url('${esc(url)}')` : ""}">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" />${seg ? `<polyline class="seg" points="${seg}" />` : ""}</svg>
    <span class="rotulo rot-largada" style="left:${sx * 100}%;top:${sy * 100}%">LARGADA</span><span class="rotulo rot-chegada" style="left:${fx * 100}%;top:${fy * 100}%">🏁 CHEGADA</span>
    ${pontos}${quem}
    ${url ? "" : `<small class="semmapa">Porto Nyanzaru${st.eu.gm ? " · ponha a imagem do mapa na aba Corridas" : ""}</small>`}
  </div>`;
}
async function escolherImagens(esp) {
  const imgs = await OBR.assets.downloadImages(!esp);
  if (!imgs?.length) return;
  const lista = imgs.map((i) => ({ nome: i.name || "", url: i.image?.url })).filter((i) => i.url);
  const novo = esp ? { [esp]: lista[0].url } : casarImagens(lista, st.mesa);
  const n = Object.keys(novo).length;
  if (!n) { OBR.notification?.show?.("Corrida: não reconheci nenhum dinossauro pelo nome das imagens. Use o botão de cada espécie.", "WARNING"); return; }
  await salvarMesa((mesa) => { mesa.imgs = { ...(mesa.imgs || {}), ...novo }; });
  if (!esp) OBR.notification?.show?.(`Corrida: ${n} imagem(ns) de dinossauro aplicada(s).`, "SUCCESS");
}
function cartaoImagens() {
  const imgs = st.mesa.imgs || {};
  const linhas = Object.entries(ESPECIES).map(([k, e]) => `<div class="esp">${imgs[k] || IMG_PADRAO(k) ? `<img src="${esc(imgs[k] || IMG_PADRAO(k))}" alt="">` : `<span class="sem">?</span>`}<b>${e.nome}</b>
    <button class="btn mini" data-acao="img-esp" data-e="${k}">"Trocar"</button>${imgs[k] ? `<button class="btn mini" data-acao="img-tirar" data-e="${k}">✕</button>` : ""}</div>`).join("");
  return `<section class="card"><h3>🦖 Imagens dos dinossauros</h3>
    <p class="dica">Suba as imagens no Owlbear e escolha todas de uma vez: reconheço pelo nome da imagem: o nome de um dinossauro da corrida (Zongo, Trovão da Montanha…) vale só para ele, e o nome da espécie (Tiranossauro, Alossauro, Tricerátopo…) vale para todos daquela espécie. A extensão já vem com uma imagem para cada espécie; o que você escolher aqui substitui a padrão.</p>
    <button class="btn" data-acao="img-todas">Escolher imagens do Owlbear</button>
    <div class="esps">${linhas}</div></section>`;
}
async function escolherMapa() {
  const imgs = await OBR.assets.downloadImages(false);
  const url = imgs?.[0]?.image?.url;
  if (url) await salvarMesa((mesa) => { mesa.mapa = url; });
}

function pista(calc, grande = false) {
  const { n, comprimento: L, run: r } = calc;
  const zonas = calc.nomes.map((nm, i) => `<div class="zona${r.est === "corre" && r.t === i ? " atual" : ""}" style="left:${(i / n) * 100}%;width:${100 / n}%" title="${esc(nm)}"><span>${i + 1}</span>${grande ? `<em>${esc(nm)}</em>` : ""}</div>`).join("");
  const marcas = Array.from({ length: n + 1 }, (_, i) => `<span style="left:${(i / n) * 100}%">${Math.round((i * L) / n)}</span>`).join("");
  const raias = calc.correndo.map((c) => {
    const pct = Math.min(100, (c.total / L) * 100);
    const fora = c.foraEm != null;
    const eu = c.pid === st.eu.id;
    return `<div class="raia${fora ? " fora" : ""}${eu ? " eu" : ""}" style="--cor:${c.mt.cor}">
      <span class="rot">${esc(c.nomeCav)} · ${esc(c.mt.nome)}</span>
      <div class="corredor" style="left:${pct}%;transform:translateX(-${pct}%)" title="${esc(c.nomeCav)} com ${esc(c.mt.nome)}: ${c.total} pés">
        ${icone(c.mt)}<b>${fora ? (c.motivo === "louco" ? "💥" : "✖") : c.total}</b>${calc.combate ? `<small class="pvb${c.pv <= c.pvMax / 2 ? " baixo" : ""}">❤ ${c.pv}${!fora && (desvCombate(c, calc) || (calc.run.est === "corre" && calc.run.hit?.[c.mid] === calc.run.t)) ? ' <span title="desvantagem no Adestrar Animais (atingido ou ferido)">🩸</span>' : ""}</small>` : ""}${c.pos === 1 && !fora && c.total > 0 ? "<i>👑</i>" : ""}
      </div></div>`;
  }).join("");
  return `<div class="pista${grande ? " grande" : ""}">
    <div class="zonas">${zonas}<div class="chegada" title="Chegada">🏁</div></div>
    <div class="raias">${raias || `<p class="vazio">Ninguém na pista ainda.</p>`}</div>
    <div class="regua">${marcas}<small>pés</small></div>
  </div>`;
}

function statusLinha(calc) {
  const r = calc.run;
  if (r.est === "prep") return `<span class="tag prep">Preparação</span> ${calc.correndo.length} corredores · ${calc.n} trechos`;
  if (r.est === "corre" && calc.faseIni) return `<span class="tag corre">Largada</span> <b>Iniciativa</b>${calc.pendIni.length ? ` · faltam ${calc.pendIni.length}` : " · todos rolaram"}`;
  if (r.est === "fim") return `<span class="tag fim">Encerrada</span> Vencedor: <b>${esc(calc.ordem[0]?.nomeCav || "—")}</b>`;
  return `<span class="tag corre">Trecho ${r.t + 1} de ${calc.n}</span> <b>${esc(calc.nomes[r.t])}</b>${calc.pendentes.length ? ` · faltam ${calc.pendentes.length}` : " · todos rolaram"}`;
}

function ficha(c) {
  const t = c.mt.t;
  return `<details class="ficha"><summary>Ficha</summary><div class="fx"><span><b>CA</b> ${t.ca}</span><span><b>PV</b> ${c.pv ?? t.pv}/${t.pv}</span><span><b>${esc(t.arma)}</b> ${sinal(t.atk)} · ${t.dano}</span><span><b>Desl.</b> ${t.d[0]}/${t.d[1]} pés</span><span><b>CD</b> ${t.cd}${t.louco ? "*" : ""}</span></div>${c.mt.nota ? `<p>${esc(c.mt.nota)}</p>` : ""}</details>`;
}

const memoOdds = new Map();
function oddsDe(calc) {
  const sig = calc.rk + "|" + calc.correndo.filter((c) => c.foraEm == null).map((c) => c.mid + c.mod).join(",");
  if (!memoOdds.has(sig)) memoOdds.set(sig, Object.fromEntries(Object.entries(chances(calc)).map(([k, v]) => [k, odd(v)])));
  return memoOdds.get(sig);
}

function painelApostas(calc) {
  const r = calc.run;
  const od = oddsDe(calc);
  const nome = (mid) => montaria(st.mesa, mid)?.nome || mid;
  const res = resultadoApostas(calc, st.jog);
  const meu = res.find((a) => a.pid === st.eu.id);
  const minhas = meu ? meu.itens.map((i, k) => `<li>${i.valor} PO em <b>${esc(nome(i.mid))}</b> (${oddTxt(i.o)})${r.est === "fim" ? (i.ganhou ? ` ✅ +${Math.floor(i.valor * (i.o + 1))} PO` : " ❌") : ""}${r.est === "prep" ? ` <button class="b" data-acao="cancelar-aposta" data-i="${k}" title="Cancelar">×</button>` : ""}</li>`).join("") : "";
  let form = "";
  if (r.est === "prep") {
    const opts = calc.correndo.filter((c) => c.foraEm == null).sort((a, b) => od[a.mid] - od[b.mid])
      .map((c) => `<option value="${c.mid}"${st.apM === c.mid ? " selected" : ""}>${esc(c.mt.nome)} · ${esc(c.nomeCav)} (${oddTxt(od[c.mid])})</option>`).join("");
    form = `<div class="aposta"><select id="apM">${opts}</select><input id="apV" type="number" min="1" value="${st.apV || 10}"><span>PO</span><button class="btn pri mini" data-acao="apostar">Apostar</button></div>
      <p class="dica">Se o seu escolhido vencer, você recebe o valor apostado vezes (odds + 1). Tire o valor do seu cartão de Moedas na ficha.</p>`;
  }
  if (st.eu.gm) {
    const lista = res.map((a) => `<p><b>${esc(a.nome)}</b>: ${a.itens.map((i) => `${i.valor} PO em ${esc(nome(i.mid))} (${oddTxt(i.o)})${r.est === "fim" ? (i.ganhou ? " ✅" : " ❌") : ""}`).join(", ")}${r.est === "fim" ? ` → ${a.recebe ? `recebe <b>${a.recebe} PO</b>` : "perdeu"}` : ""}</p>`).join("");
    if (!form && !lista) return "";
    return `<section class="card apostas"><h3>🎲 Apostas</h3>${form}${minhas ? `<p class="dica">Suas apostas (mestre):</p><ul class="minhas">${minhas}</ul>` : ""}${lista ? `<p class="dica">Todas as apostas:</p>${lista}` : ""}</section>`;
  }
  if (!form && !minhas) return "";
  return `<section class="card apostas"><h3>🎲 Apostas</h3>${form}${minhas ? `<ul class="minhas">${minhas}</ul>` : ""}${r.est === "fim" && meu ? `<p><b>${meu.recebe ? `Você recebe ${meu.recebe} PO` : "Não foi dessa vez."}</b></p>` : ""}</section>`;
}

function barraVida(c, calc) {
  const pct = Math.round((c.pv / c.pvMax) * 100);
  const meia = c.pv <= c.pvMax / 2, r = calc?.run;
  const nota = meia ? " · ferido: desvantagem nos testes"
    : r?.hit?.[c.mid] === r?.t && r?.est === "corre" ? " · atingido: desvantagem no próximo trecho"
    : calc && desvCombate(c, calc) === 2 ? " · atingido: desvantagem neste trecho" : "";
  return `<div class="barra vida${meia ? " baixo" : ""}"><i style="width:${pct}%"></i><span>❤ ${esc(c.mt.nome)}: ${c.pv}/${c.pvMax} PV · CA ${c.mt.t.ca}${nota}</span></div>`;
}

function blocoAtaque(c, calc) {
  if (!calc.combate || calc.run.est !== "corre" || calc.faseIni || c.foraEm != null) return "";
  if (calc.vez !== c) return "";
  const alvos = alvosPerto(calc, c);
  const t = c.mt.t;
  if (calc.run.atkT?.[c.mid] === calc.run.t) return `<p class="dica">⚔ Seu dinossauro já atacou neste trecho.</p>`;
  if (!alvos.length) return `<p class="dica">⚔ Nenhum dinossauro a até 15 pés para atacar.</p>`;
  return `<div class="atk"><p class="atk-t">⚔ Atacar com ${esc(t.arma)} (${sinal(t.atk)} para acertar, ${t.dano} de dano). Escolha o alvo:</p>${alvos.map((o) => `<button class="btn alvo" data-acao="atacar" data-m="${c.mid}" data-alvo="${o.mid}" ${st.ocupado ? "disabled" : ""}>🎯 ${icone(o.mt, "p")} <b>${esc(o.mt.nome)}</b> <small>CA ${o.mt.t.ca} · ${o.pv}/${o.pvMax} PV</small></button>`).join("")}</div>`;
}

function barras(mt) {
  const a = atributos(mt);
  return `<div class="trunfo">${[["vel", "Velocidade"], ["atk", "Ataque"], ["def", "Defesa"]].map(([k, nm]) => `<div class="tb"><span>${nm}</span><i><b class="tb-${k}" style="width:${Math.round(a[k] * 100)}%"></b></i></div>`).join("")}</div>`;
}
function guiar(t) {
  return t.cd >= 15 ? `<span class="tag dif">difícil de guiar</span>` : t.cd <= 10 ? `<span class="tag fac">fácil de guiar</span>` : `<span class="tag">guia normal</span>`;
}
function cartaoMontaria(c, calc, { escolha = false, grande = false } = {}) {
  const t = c.mt.t;
  const meu = c.pid === st.eu.id;
  const dono = c.pid ? (meu ? "você" : esc(c.nomeCav)) : c.mt.cav ? `PNJ: ${esc(c.mt.cav)}` : "sem cavaleiro";
  const vagas = vagasJogadores(calc, st.eu.id);
  const rival = !c.pid && !!c.mt.cav;
  const livre = escolha && !c.pid && !rival && calc.run.est === "prep" && !st.eu.gm;
  const pode = livre && vagas.cabe;
  return `<div class="mont st${meu ? " minha" : ""}${c.mt.jess ? " jess" : ""}${grande ? " g" : ""}" style="--cor:${c.mt.cor}">
    <div class="st-img">${c.mt.img ? `<img src="${esc(c.mt.img)}" alt="">` : `<span class="emo">${c.mt.icone}</span>`}</div>
    <div class="info"><b>${esc(c.mt.nome)}</b>${c.mt.jess ? ` <span class="selo">Jessamine</span>` : ""}
      <small>${esc(ESPECIES[c.mt.esp]?.nome || t.nome)} · ${c.mt.patas} patas</small>
      <small class="quem">${dono}</small>
      ${barras(c.mt)}
      <div class="tags">${guiar(t)}${t.louco ? `<span class="tag dif" title="Com chicote, falhar por 5 ou mais faz o dinossauro enlouquecer">⚠ temperamental</span>` : ""}</div>
      ${c.mt.curio?.[0] ? `<p class="curio">🦴 <b>Fato:</b> ${esc(c.mt.curio[0])}</p>` : ""}${c.mt.curio?.[1] ? `<p class="curio lenda">✨ <b>Dizem em Chult:</b> ${esc(c.mt.curio[1])}</p>` : ""}
      </div>
    ${pode ? `<button class="btn pri mini" data-acao="montar" data-m="${c.mid}">Montar</button>` : escolha && rival && calc.run.est === "prep" && !st.eu.gm ? `<small class="lotado">rival: já tem cavaleiro</small>` : livre ? `<small class="lotado">3 jogadores já escolheram</small>` : ""}
  </div>`;
}

const ordemEscolha = (calc) => [...calc.corredores].sort((a, b) => (b.mt.jess ? 1 : 0) - (a.mt.jess ? 1 : 0) || (!a.mt.cav && !a.pid ? 0 : 1) - (!b.mt.cav && !b.pid ? 0 : 1));
function telaEscolha(calc) {
  const eu = calc.corredores.find((x) => x.pid === st.eu.id);
  const vagas = vagasJogadores(calc, null);
  const msg = st.eu.gm ? `Jogadores escolhidos: ${vagas.n} de ${MAX_JOGADORES}.` : eu ? `Você vai correr com <b>${esc(eu.mt.nome)}</b>. <button class="btn mini" data-acao="desmontar">Trocar</button>` : vagasJogadores(calc, st.eu.id).cabe ? "Escolha sua montaria entre os dinossauros sem cavaleiro." : `Esta prova já tem ${MAX_JOGADORES} jogadores.`;
  const pat = calc.def.patas ? `Só dinossauros de ${calc.def.patas} patas.` : "Vale qualquer dinossauro.";
  return `<p class="narra-t">🦖 ${pat} ${msg}</p><div class="monts grade">${ordemEscolha(calc).map((x) => cartaoMontaria(x, calc, { escolha: true, grande: true })).join("")}</div>${st.eu.gm ? botoesTelao(calc) : ""}`;
}
function painelJogador(calc, compacto = false) {
  if (st.eu.gm) return "";
  const c = calc.corredores.find((x) => x.pid === st.eu.id);
  if (!c && compacto) return `<p class="dica">Você não está nesta corrida. Escolha a montaria no painel da extensão.</p>`;
  const eu = st.jog[st.eu.id] || {};
  const pedido = eu.esc?.[calc.def.id]?.[0];
  if (!c) {
    const lista = ordemEscolha(calc);
    return `<section class="card"><h3>Escolha sua montaria</h3>
      ${pedido && montaria(st.mesa, pedido)?.cav ? `<p class="aviso">${esc(montaria(st.mesa, pedido)?.nome)} tem cavaleiro PNJ agora. Escolha outro.</p>` : pedido ? `<p class="aviso">Alguém montou ${esc(montaria(st.mesa, pedido)?.nome)} antes de você. Escolha outra.</p>` : ""}
      ${calc.run.est !== "prep" ? `<p class="aviso">A corrida já começou. Peça ao mestre para te colocar numa montaria.</p>` : `<p class="dica">Só dá para montar os dinossauros sem cavaleiro (os da Jessamine e os do estábulo). Os que têm piloto PNJ são seus rivais.</p>`}
      ${vagasJogadores(calc, st.eu.id).cabe ? "" : `<p class="aviso">Esta prova já tem ${MAX_JOGADORES} jogadores. Peça ao mestre se quiser entrar.</p>`}
      <button class="btn" data-acao="telao">📺 Escolher em tela cheia</button>
      <div class="monts">${lista.map((x) => cartaoMontaria(x, calc, { escolha: true })).join("")}</div></section>`;
  }
  const t = calc.run.t;
  const tr = c.trechos[t];
  const louco = c.mt.t.louco;
  let acao = "";
  if (calc.run.est === "prep") acao = `<p class="dica">Esperando a largada do mestre. Para trocar, toque em Montar em outro dinossauro abaixo.</p><button class="btn mini" data-acao="desmontar">Desistir desta montaria</button><button class="btn mini" data-acao="telao">📺 Ver em tela cheia</button>${compacto ? "" : `<div class="monts">${ordemEscolha(calc).map((x) => cartaoMontaria(x, calc, { escolha: true })).join("")}</div>`}`;
  else if (calc.run.est === "fim") acao = `<p class="dica">Corrida encerrada. Você terminou em ${c.pos}º com ${c.total} pés.</p>`;
  else if (c.foraEm != null) acao = `<p class="aviso">${c.motivo === "louco" ? "Seu dinossauro enlouqueceu." : "Você está fora da corrida."}</p>`;
  else if (calc.faseIni) {
    const b = +eu.iniB || 0;
    acao = c.ini ? `<p class="dica">Sua iniciativa: <b>${c.ini.total}</b>. Esperando os outros e o mestre começar.</p>`
      : `<button class="btn pri grande" data-acao="rolarini" ${st.ocupado ? "disabled" : ""}>${st.ocupado ? "🎲 Rolando…" : "🎲 Rolar iniciativa"} (d20 ${sinal(b)})</button><p class="dica">A iniciativa é a do cavaleiro (d20 + Destreza). Ela define a ordem dos turnos em todos os trechos.</p>`;
  }
  else if (tr?.pendente && calc.vez && calc.vez !== c) {
    const pos = calc.ordemIni.indexOf(c) + 1;
    acao = `<p class="espera">⏳ Vez de <b>${esc(calc.vez.nomeCav || calc.vez.mt.nome)}</b>. Você é o ${pos}º na ordem dos turnos.</p>`;
  }
  else if (tr?.pendente) {
    const aj = tr.aj || [];
    const extras = [aj[0] ? `${sinal(aj[0])} do mestre` : "", aj[1] === "v" ? "vantagem do mestre" : aj[1] === "d" ? "desvantagem do mestre" : "", motivoDesv(desvCombate(c, calc))].filter(Boolean);
    const modos = [["Normal", 0], ["Vantagem", 1], ["Desvantagem", 2], ["🪢 Chicote", 3]];
    acao = `<p class="suavez">⭐ É a sua vez!${calc.combate ? " Ataque primeiro, se quiser, e depois role." : ""}</p><div class="modos">${modos.map(([nm, v]) => `<button class="chip${st.modo === v ? " on" : ""}" data-acao="modo" data-v="${v}">${nm}</button>`).join("")}</div>
      ${st.modo === 3 ? `<p class="dica">Chicote dá vantagem.${louco ? " <b>Cuidado:</b> se falhar por 5 ou mais, o dinossauro enlouquece e sai da corrida." : ""}</p>` : ""}
      ${extras.length ? `<p class="dica">${extras.join(" · ")}</p>` : ""}
      <button class="btn pri grande" data-acao="rolar" ${st.ocupado ? "disabled" : ""}>${st.ocupado ? "🎲 Rolando…" : "🎲 Rolar"} Adestrar Animais (${sinal(c.mod)}) · CD ${c.mt.t.cd}</button>`;
  } else acao = `<p class="res ${tr.res}">${textoRolagem(tr)}</p><p class="dica">Esperando os outros e o mestre passar para o próximo trecho.</p>`;
  const vida = calc.combate ? barraVida(c, calc) : "";
  if (compacto) return `<section class="card eu"><div class="linha">${icone(c.mt)}<div class="info"><b>${esc(c.nomeCav)} · ${esc(c.mt.nome)}</b><small>${sinal(c.mod)} · CD ${c.mt.t.cd}${louco ? "*" : ""} · ${c.total} pés · ${c.pos || "—"}º</small></div></div>${vida}${acao}${blocoAtaque(c, calc)}</section>`;
  return `<section class="card eu">
    <div class="linha">${icone(c.mt, "g")}<div class="info"><b>${esc(c.mt.nome)}</b><small>${esc(c.mt.t.nome)} · desl. ${c.mt.t.d[0]}/${c.mt.t.d[1]} · CD ${c.mt.t.cd}${louco ? "*" : ""}${calc.combate ? ` · PV ${c.pv}/${c.pvMax}` : ""}</small></div>
      <div class="total"><b>${c.total}</b><small>pés · ${c.pos || "—"}º</small></div></div>
    <div class="campos">
      <label>Cavaleiro <input data-campo="nome" value="${esc(eu.nome || st.eu.nome)}" maxlength="30"></label>
      <label title="Vem da sua ficha do DiceCloud. Sem proficiência? Use o seu modificador de Sabedoria.">Adestrar Animais${st.ficha?.mod != null ? " (da ficha)" : ""} <input data-campo="mod" type="number" value="${+eu.mod || 0}" min="-5" max="20"></label>
      <label title="Bônus de iniciativa do cavaleiro (Destreza). Vem da ficha do DiceCloud quando dá.">Iniciativa${st.ficha?.ini != null ? " (da ficha)" : ""} <input data-campo="iniB" type="number" value="${+eu.iniB || 0}" min="-5" max="15"></label>
    </div>
    ${vida}
    ${st.fichaMsg === "sem" ? `<p class="aviso">Não achei sua ficha do DiceCloud neste navegador. Carregue a ficha na extensão DiceCloud ou digite seu bônus de Adestrar Animais acima.</p>` : ""}
    ${acao}
    ${blocoAtaque(c, calc)}
    ${ficha(c)}
  </section>`;
}

/** O mestre digita o d20 que saiu (se o dado do jogador deu erro). Já é o dado final: vantagem e desvantagem já escolhidas. */
async function digitarRolagem(mid, v, ch) {
  if (!(v >= 1 && v <= 20)) { OBR.notification?.show?.("Digite o valor do d20, de 1 a 20.", "WARNING"); return; }
  const id = verId();
  await salvarMesa((mesa) => {
    const calc = calcular(mesa, st.jog, id);
    const c = calc.corredores.find((x) => x.mid === mid);
    const r = run(mesa, id);
    if (c && c.trechos[r.t]?.pendente) (r.rol[mid] ||= {})[r.t] = [v, v, 0, c.mod, ch ? 1 : 0, 0, Date.now()];
  });
  const calc = calcular(lerSala(await OBR.room.getMetadata()).mesa, st.jog, id);
  const c = calc.corredores.find((x) => x.mid === mid);
  const tr = c?.trechos[calc.run.t];
  if (tr && !tr.pendente) logar({ character: c.nomeCav, label: `🏁 ${c.mt.nome}, trecho ${calc.run.t + 1} (valor digitado pelo mestre)`, detail: textoRolagem(tr).replace(/ = \d+ vs/, " vs"), total: tr.total });
}
/** Quem ainda não rolou neste trecho, com rolar pelo jogador ou digitar o valor. */
function faltaRolar(calc) {
  if (calc.run.est !== "corre") return "";
  if (calc.faseIni) {
    const linhasI = calc.pendIni.map((c) => `<div class="fr" style="--cor:${c.mt.cor}">${icone(c.mt)}<div class="info"><b>${esc(c.nomeCav || "sem cavaleiro")}</b><small>${esc(c.mt.nome)} · ${c.pid ? "jogador" : "PNJ"} · iniciativa ${sinal(bonusIni(c))}</small></div>
    <button class="btn mini" data-acao="inipor" data-m="${c.mid}">🎲 Rolar por ${c.pid ? "ele" : "PNJ"}</button>
    <span class="dg"><input type="number" min="-5" max="40" placeholder="total" data-dgi="${c.mid}" title="Iniciativa total que saiu (d20 + Destreza)"><button class="btn mini" data-acao="digitarini" data-m="${c.mid}">OK</button></span></div>`).join("");
    return `<div class="falta"><h4>🎲 Iniciativa: ${calc.pendIni.length ? `falta rolar (${calc.pendIni.length})` : "todos rolaram"}</h4>${linhasI}<small class="dica">Digite a iniciativa total (d20 + Destreza). Quem não rolar, o mestre rola ao começar.</small></div>`;
  }
  if (!calc.pendentes.length) return `<div class="falta ok">✅ Todos rolaram neste trecho.</div>`;
  const linhas = calc.ordemIni.filter((c) => calc.pendentes.includes(c)).map((c) => `<div class="fr${calc.vez === c ? " vez" : ""}" style="--cor:${c.mt.cor}">${icone(c.mt)}<div class="info"><b>${calc.vez === c ? "▶ " : ""}${esc(c.nomeCav || "sem cavaleiro")}</b><small>${esc(c.mt.nome)} · ${c.pid ? "jogador" : "PNJ"} · ${sinal(c.mod)} · CD ${c.mt.t.cd}</small></div>
    <button class="btn mini" data-acao="rolarpor" data-m="${c.mid}" ${st.ocupado ? "disabled" : ""}>🎲 Rolar por ${c.pid ? "ele" : "PNJ"}</button>
    <span class="dg"><input type="number" min="1" max="20" placeholder="d20" data-dg="${c.mid}" title="Valor do d20 que saiu (já com vantagem/desvantagem escolhida)"><label class="mini" title="Usou o chicote (vantagem, mas pode enlouquecer)"><input type="checkbox" data-dgch="${c.mid}"> chicote</label><button class="btn mini" data-acao="digitar" data-m="${c.mid}">OK</button></span></div>`).join("");
  return `<div class="falta"><h4>🎲 Falta rolar (${calc.pendentes.length}) <button class="btn mini" data-acao="rolartodos">Rolar por todos</button></h4>${linhas}<small class="dica">Digite só o d20 que saiu; o modificador e os ajustes do mestre entram sozinhos.</small></div>`;
}
function painelMestre(calc) {
  if (!st.eu.gm) return "";
  const r = calc.run;
  const ultimo = r.t >= calc.n - 1;
  let botoes = "";
  if (r.est === "prep") botoes = `<button class="btn pri grande" data-acao="largada">🏁 Largada!</button>`;
  else if (r.est === "corre" && calc.faseIni) botoes = `<button class="btn pri grande" data-acao="comecar">▶ Começar a corrida (trecho 1)${calc.pendIni.length ? ` <small>(${calc.pendIni.length} sem iniciativa: o mestre rola)</small>` : ""}</button>`;
  else if (r.est === "corre") botoes = `<button class="btn pri grande" data-acao="avancar">${ultimo ? "🏆 Encerrar corrida" : `Próximo trecho ▶`}${calc.pendentes.length ? ` <small>(${calc.pendentes.length} sem rolar: o mestre rola)</small>` : ""}</button>
      <button class="btn mini" data-acao="voltar">◀ Voltar trecho</button>`;
  else botoes = `<button class="btn mini" data-acao="voltar">Reabrir o último trecho</button>`;
  const confirmar = st.confirmar === "reiniciar";
  if (!calc.def.livre) botoes += ` <button class="btn mini${r.atq ? " on" : ""}" data-acao="atq" title="Na prova livre os ataques valem sempre">${r.atq ? "⚔ Ataques ligados" : "⚔ Liberar ataques"}</button>`;
  botoes += ` <button class="btn mini perigo" data-acao="reiniciar">${confirmar ? "Confirmar: apagar as rolagens?" : "Reiniciar"}</button>
    <button class="btn mini" data-acao="telao-todos">📺 Pista na tela de todos</button>`;
  const dica = r.est === "corre" ? (calc.def.dicas?.[r.t] || TRECHOS[r.t]?.dica) : r.est === "fim" ? "Prêmios extras opcionais (Annotated ToA): Chave da Cidade (comida e pousada de graça, vantagem em Carisma por uma semana), Anel de Ubtao (vantagem em Sobrevivência e Adestrar Animais com dinossauros) ou um jantar com um príncipe mercador." : "";
  const linhas = calc.corredores.map((c) => linhaMestre(c, calc)).join("");
  return `<section class="card mestre"><h3>Mestre</h3><div class="botoes">${botoes}</div>
    ${faltaRolar(calc)}
    ${dica ? `<p class="dica">💡 ${esc(dica)}</p>` : ""}
    <div class="linhas">${linhas}</div></section>`;
}

/** Ataques dos dinossauros que não estão com jogadores: o mestre escolhe atacante e alvo num clique. */
function ataquesPNJ(calc) {
  if (!calc.combate || calc.run.est !== "corre" || !calc.vez || calc.vez.pid) return "";
  const linhas = [calc.vez].map((c) => {
    const alvos = alvosPerto(calc, c);
    const ja = calc.run.atkT?.[c.mid] === calc.run.t;
    return `<div class="apnj">${icone(c.mt)}<b>${esc(c.mt.nome)}</b><small>${esc(c.mt.t.arma)} ${sinal(c.mt.t.atk)}, ${c.mt.t.dano} · ❤ ${c.pv}/${c.pvMax}</small>
      <div class="alvos">${ja ? `<span class="feito">já atacou neste trecho</span>` : alvos.length ? alvos.map((o) => `<button class="btn mini alvo" data-acao="atacar" data-m="${c.mid}" data-alvo="${o.mid}" ${st.ocupado ? "disabled" : ""}>🎯 ${esc(o.mt.nome)} <small>CA ${o.mt.t.ca} · ${o.pv} PV</small></button>`).join("") : `<span class="feito">ninguém a até 15 pés</span>`}</div></div>`;
  }).join("");
  return linhas ? `<section class="card"><h3>⚔ Vez do PNJ: ${esc(calc.vez.nomeCav || calc.vez.mt.nome)}</h3>${linhas}<button class="btn mini" data-acao="rolarpor" data-m="${calc.vez.mid}">🎲 Rolar Adestrar ${calc.run.atkT?.[calc.vez.mid] === calc.run.t ? "" : "sem atacar"}</button></section>` : "";
}

function botoesTelao(calc) {
  const r = calc.run;
  if (r.est === "prep") return `<button class="btn pri grande" data-acao="largada">🏁 Largada!</button>`;
  if (r.est === "fim") return "";
  const ultimo = r.t >= calc.n - 1;
  if (calc.faseIni) return `<button class="btn pri grande" data-acao="comecar">▶ Começar a corrida (trecho 1)</button>${faltaRolar(calc)}`;
  return `<button class="btn pri grande" data-acao="avancar">${ultimo ? "🏆 Encerrar corrida" : "Próximo trecho ▶"}</button>${faltaRolar(calc)}${ataquesPNJ(calc)}`;
}

function linhaMestre(c, calc) {
  const r = calc.run;
  const t = r.t;
  const tr = c.trechos[t];
  const aj = r.aj?.[c.mid]?.[t] || [0, "", 0];
  const fora = c.foraEm != null;
  if (r.est === "prep") {
    const opts = [`<option value="auto"${!(c.mid in (r.dono || {})) ? " selected" : ""}>${c.pid && !r.dono?.[c.mid] ? `Escolheu: ${esc(c.nomeCav)}` : c.mt.cav ? `PNJ: ${esc(c.mt.cav)}` : "Sem cavaleiro"}</option>`,
      ...st.festa.map((p) => `<option value="${p.id}"${r.dono?.[c.mid] === p.id ? " selected" : ""}>Jogador: ${esc(st.jog[p.id]?.nome || p.name)}</option>`),
      `<option value="ninguem"${r.dono?.[c.mid] === "" ? " selected" : ""}>Não corre</option>`].join("");
    return `<div class="lm${c.ativo ? "" : " inativo"}" style="--cor:${c.mt.cor}">${icone(c.mt)}<div class="info"><b>${esc(c.mt.nome)}</b><small>${esc(c.mt.t.nome)} · CD ${c.mt.t.cd}${c.mt.t.louco ? "*" : ""}</small></div>
      <select data-acao="designar" data-m="${c.mid}">${opts}</select>
      ${!c.pid && c.mt.cav ? `<label class="mini">mod <input type="number" data-acao="modpnj" data-m="${c.mid}" value="${c.mod}"></label>` : `<span class="mini">${sinal(c.mod)}</span>`}</div>`;
  }
  if (!c.ativo) return "";
  let res = "";
  if (fora) res = `<span class="res louco">${c.motivo === "louco" ? "💥 enlouqueceu" : "fora"}</span>`;
  else if (r.est === "fim") res = `<span class="res">${c.pos}º · ${c.total} pés</span>`;
  else if (tr?.pendente) res = `<span class="res pend">aguardando${c.pid ? "" : ""}</span>`;
  else res = `<span class="res ${tr.res}" title="${esc(textoRolagem(tr))}">${tr.total} → +${tr.ganho}${tr.ch ? " 🪢" : ""}</span>`;
  const alvos = alvosPerto(calc, c);
  const bt = (a, txt, on = false, title = "") => `<button class="b${on ? " on" : ""}" data-acao="aj" data-oq="${a}" data-m="${c.mid}" title="${title}">${txt}</button>`;
  const controles = r.est === "corre" && !fora ? `
    ${bt("-5", "−5", false, "−5 no teste deste trecho")}${bt("+5", "+5", false, "+5 no teste deste trecho")}${aj[0] ? `<button class="b on" data-acao="aj" data-oq="0" data-m="${c.mid}" title="Zerar bônus">${sinal(aj[0])}</button>` : ""}
    ${bt("v", "V", aj[1] === "v", "Vantagem neste trecho")}${bt("d", "D", aj[1] === "d", "Desvantagem neste trecho")}
    ${tr?.pendente ? `<button class="b" data-acao="rolarpor" data-m="${c.mid}" title="Rolar por ele">🎲</button>` : `<button class="b" data-acao="aj" data-oq="anular" data-m="${c.mid}" title="Anular a rolagem deste trecho (rola de novo)">↺</button>`}` : "";
  const pv = calc.combate ? `<span class="pv${c.pv <= c.pvMax / 2 ? " baixo" : ""}"><button class="b" data-acao="pv" data-v="-1" data-m="${c.mid}">−</button>${c.pv}/${c.pvMax}<button class="b" data-acao="pv" data-v="1" data-m="${c.mid}">+</button></span>` : "";
  const atq = calc.combate && r.est === "corre" && !fora && alvos.length
    ? (st.ataque === c.mid
      ? `<span class="alvos"><small>Alvo:</small>${alvos.map((o) => `<button class="btn mini alvo" data-acao="atacar" data-m="${c.mid}" data-alvo="${o.mid}">🎯 ${esc(o.mt.nome)} <small>CA ${o.mt.t.ca} · ${o.pv} PV</small></button>`).join("")}<button class="b" data-acao="ataque-cancela" title="Cancelar">×</button></span>`
      : (r.atkT?.[c.mid] === r.t ? `<span class="mini feito">⚔ já atacou</span>` : `<button class="btn mini atacar" data-acao="ataque" data-m="${c.mid}" title="Pode atacar: ${esc(alvos.map((o) => o.mt.nome).join(", "))}">⚔ Atacar</button>`))
    : "";
  return `<div class="lm${fora ? " inativo" : ""}" style="--cor:${c.mt.cor}">${icone(c.mt)}
    <div class="info"><b>${esc(c.nomeCav)}</b><small>${esc(c.mt.nome)} · ${sinal(c.mod)} · ${c.total} pés</small></div>
    ${res}<div class="ctl">${controles}${pv}${atq}<button class="b" data-acao="tirar" data-m="${c.mid}" title="${fora ? "Voltar à corrida" : "Tirar da corrida"}">${fora ? "↩" : "✖"}</button></div></div>`;
}

function placar(calc) {
  const cab = calc.nomes.map((nm, i) => `<th title="${esc(nm)}" class="${calc.run.est === "corre" && calc.run.t === i ? "atual" : ""}">${i + 1}</th>`).join("");
  const linhas = calc.ordem.map((c) => {
    const cels = c.trechos.map((tr, i) => {
      if (tr.fora) return `<td class="f">—</td>`;
      if (tr.pendente) return `<td class="p">${calc.run.est !== "prep" && i <= calc.run.t ? "…" : ""}</td>`;
      return `<td class="${tr.res}" title="${esc(textoRolagem(tr))}">${tr.res === "louco" ? "💥" : tr.ganho}${tr.ch ? "<sup>🪢</sup>" : ""}</td>`;
    }).join("");
    return `<tr style="--cor:${c.mt.cor}"><td class="pos">${c.foraEm != null ? "✖" : calc.run.est === "prep" ? "—" : c.pos}</td><td class="nome">${icone(c.mt)} <span><b>${esc(c.nomeCav)}</b><small>${esc(c.mt.nome)}</small></span></td>${cels}<td class="tot">${c.total}</td></tr>`;
  }).join("");
  const premios = calc.def.premios || PREMIOS;
  const podio = calc.run.est === "fim" ? `<section class="card podio"><h3>🏆 Resultado</h3>${calc.ordem.filter((c) => c.foraEm == null).slice(0, premios.length).map((c) => `<p>${["🥇", "🥈", "🥉"][c.pos - 1] || `${c.pos}º`} <b>${esc(c.nomeCav)}</b> com ${esc(c.mt.nome)}: ${c.total} pés${premios[c.pos - 1] ? ` · <b>${premios[c.pos - 1]} PO</b>` : ""}</p>`).join("")}</section>` : "";
  return `${podio}<div class="tabela"><table><thead><tr><th>#</th><th>Corredor</th>${cab}<th>Total</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="dica legenda"><span class="sucesso">sucesso</span> <span class="falha">falha</span> <span class="falha5">falha por 5+</span> · 🪢 chicote · passe o mouse num número para ver a rolagem.</p>
    <section class="card"><h3>Fichas dos dinossauros</h3>${calc.correndo.map((c) => `<div class="lf" style="--cor:${c.mt.cor}">${icone(c.mt)}<div class="info"><b>${esc(c.mt.nome)}</b> <small>${esc(c.mt.t.nome)} · ${esc(c.nomeCav)}</small>${ficha(c)}</div></div>`).join("")}</section>
    ${Object.keys(IMG_COMMONS).length ? `<details class="regras"><summary>Créditos das imagens</summary><ul>${Object.entries(IMG_COMMONS).map(([mid, i]) => `<li>${esc(MONTARIAS[mid]?.nome || mid)}: ${esc(i.credito)}, via Wikimedia Commons</li>`).join("")}<li>As demais: imagens enviadas pelo mestre.</li></ul></details>` : ""}
    <details class="regras"><summary>Regras da corrida</summary><ul>
      <li>Em cada trecho, cada cavaleiro faz Sabedoria (Adestrar Animais) contra a CD do dinossauro.</li>
      <li>Sucesso: anda o número maior do deslocamento. Falha: o menor. Falha por 5 ou mais: não anda.</li>
      <li>Chicote dá vantagem. Nos dinossauros com *, se o teste com chicote falhar por 5 ou mais, o bicho enlouquece e sai da corrida.</li>
      <li>Depois do último trecho, vence quem andou mais. Prêmios: ${premios.map((p, i) => `${i + 1}º ${p} PO`).join(", ")}.</li>
      ${calc.combate ? "<li>Prova livre: dinossauros a até 15 pés um do outro podem se atacar. Com metade dos PV ou menos, o cavaleiro rola com desvantagem. Quem leva um ataque que acerta rola com desvantagem no trecho seguinte (não acumula).</li>" : ""}
    </ul></details>`;
}

function abaMestre() {
  const mesa = st.mesa;
  const tam = new Blob([JSON.stringify(st.meta)]).size;
  const corridas = listaCorridas(mesa).map((d) => {
    const r = mesa.runs?.[d.id];
    const est = !r ? "não começou" : r.est === "prep" ? "preparação" : r.est === "fim" ? "encerrada" : `trecho ${r.t + 1}`;
    const extra = mesa.extra.some((x) => x.id === d.id);
    return `<div class="lc${mesa.ativa === d.id ? " ativa" : ""}"><div class="info"><b>${esc(d.nome)}</b><small>${d.montarias.length} corredores · ${d.trechos} trechos · ${est}${mesa.ativa === d.id ? " · <b>aberta para todos</b>" : ""}</small></div>
      ${mesa.ativa === d.id ? "" : `<button class="btn mini" data-acao="ativar" data-c="${d.id}">Abrir para todos</button>`}
      <button class="btn mini" data-acao="ver" data-c="${d.id}">Ver</button>
      ${extra ? `<button class="btn mini perigo" data-acao="apagar" data-c="${d.id}">${st.confirmar === `apagar:${d.id}` ? "Confirmar?" : "Apagar"}</button>` : ""}</div>`;
  }).join("");
  const todas = { ...MONTARIAS, ...(mesa.montExtra || {}) };
  const checks = Object.keys(todas).map((mid) => { const mt = montaria(mesa, mid); return `<label class="ck"><input type="checkbox" name="m" value="${mid}"> ${mt.icone} ${esc(mt.nome)} <small>${esc(mt.cav || "jogador")}</small></label>`; }).join("");
  const tipos = Object.entries(TIPOS).map(([k, t]) => `<option value="${k}">${esc(t.nome)} (${t.d[0]}/${t.d[1]}, CD ${t.cd}${t.louco ? "*" : ""})</option>`).join("");
  return `<section class="card"><h3>Corridas</h3><p class="dica">A corrida "aberta para todos" é a que os jogadores veem ao abrir a extensão.</p>${corridas}</section>
  <section class="card"><h3>Nova corrida</h3>
    <form id="nova">
      <label>Nome <input name="nome" placeholder="Ex.: Corrida da semana que vem" maxlength="50"></label>
      <div class="campos"><label>Trechos <input name="trechos" type="number" value="8" min="1" max="12"></label><label class="ck"><input type="checkbox" name="livre"> Prova livre (ataques e PV)</label></div>
      <p class="dica">Corredores (até ${MAX_CORREDORES}):</p><div class="checks">${checks}</div>
      <details><summary>Adicionar um dinossauro novo</summary>
        <label>Nome <input name="nm_nome" maxlength="40"></label>
        <label>Tipo <select name="nm_tipo">${tipos}</select></label>
        <div class="campos"><label>Piloto PNJ <input name="nm_cav" placeholder="vazio = só jogador" maxlength="40"></label><label>Mod <input name="nm_mod" type="number" value="3"></label></div>
      </details>
      <button class="btn pri" type="submit">Criar corrida</button>
    </form></section>
  <section class="card"><h3>Mapa do percurso</h3>
    <p class="dica">Suba a imagem do mapa com a rota (o de Porto Nyanzaru com as bandeiras) nos seus arquivos do Owlbear e escolha aqui. Os ícones dos dinossauros andam pela linha azul até a arena.</p>
    <div class="botoes"><button class="btn pri mini" data-acao="mapa">Escolher imagem do Owlbear</button>${mesa.mapa ? `<button class="btn mini perigo" data-acao="mapa-tirar">Tirar imagem</button>` : ""}</div>
    <label>ou cole um link <input data-campo="mapa" value="${esc(mesa.mapa || "")}" placeholder="https://…"></label></section>
  ${cartaoImagens()}
  <p class="dica">Espaço usado na sala do Owlbear (todas as extensões): ${(tam / 1024).toFixed(1)} de 16 KB.</p>`;
}

function render() {
  if (!st.mesa) return;
  const ativo = document.activeElement;
  if (ativo && ["INPUT", "SELECT", "TEXTAREA"].includes(ativo.tagName) && ativo.closest("#app") && !TELAO) { st.rendPendente = true; return; }
  st.rendPendente = false;
  const digitados = [...document.querySelectorAll("[data-dg],[data-dgi]")].filter((e) => e.value).map((e) => [e.dataset.dg ? "dg" : "dgi", e.dataset.dg || e.dataset.dgi, e.value]);
  if (digitados.length) queueMicrotask(() => { for (const [a, m, v] of digitados) { const e = document.querySelector(`[data-${a}="${m}"]`); if (e) e.value = v; } });
  const id = verId();
  const calc = calcular(st.mesa, st.jog, id);
  // corrida começada na versão em que cada um rolava a iniciativa: o mestre rola a de quem falta e segue
  if (st.eu.gm && !TELAO && calc.run.est === "corre" && calc.run.fase === "ini" && !st.migrouIni) { st.migrouIni = true; comecarTrechos().catch((e) => console.warn(e)); }
  vezAutomatica(calc);
  if (TELAO) {
    $("#app").innerHTML = `<div class="telao"><header><h1>🏁 ${esc(calc.def.nome)}</h1><div>${statusLinha(calc)}</div><button class="btn mini" data-acao="fechar">Fechar</button></header>
      ${calc.run.est === "prep" ? telaEscolha(calc) : `${calc.run.est === "corre" && TRECHOS[calc.run.t] ? `<p class="narra-t">📣 <b>${esc(TRECHOS[calc.run.t].nome)}:</b> ${esc(TRECHOS[calc.run.t].leia)}</p>` : ""}${ordemTurnos(calc)}<div class="lado">${mapa(calc, true)}<div>${cartaoAtaque(calc)}${pista(calc, true)}${st.eu.gm ? botoesTelao(calc) : painelJogador(calc, true)}</div></div>`}
      <div class="top">${calc.ordem.slice(0, 12).map((c) => `<span style="--cor:${c.mt.cor}">${c.foraEm != null ? "✖" : `${c.pos}º`} ${icone(c.mt)} ${esc(c.nomeCav)} <b>${c.total}</b></span>`).join("")}</div></div>`;
    return;
  }
  const opts = listaCorridas(st.mesa).map((d) => `<option value="${d.id}"${d.id === id ? " selected" : ""}>${esc(d.nome)}${st.mesa.ativa === d.id ? " ★" : ""}</option>`).join("");
  const abas = [["pista", "Pista"], ["placar", "Placar"], ...(st.eu.gm ? [["mestre", "Corridas"]] : [])]
    .map(([k, nm]) => `<button class="${st.aba === k ? "on" : ""}" data-acao="aba" data-v="${k}">${nm}</button>`).join("");
  let corpo = "";
  const tr = calc.run.est === "corre" ? (calc.n === 8 || calc.run.t < 8 ? TRECHOS[calc.run.t] : null) : null;
  const narra = tr && !calc.def.nomesTrechos ? `<section class="card narra"><b>📣 ${esc(tr.nome)}</b><p>${esc(tr.leia)}</p></section>` : "";
  if (st.aba === "pista") corpo = `<p class="status">${statusLinha(calc)}</p>${narra}${ordemTurnos(calc)}${cartaoAtaque(calc)}${mapa(calc)}${pista(calc)}${painelJogador(calc)}${painelMestre(calc)}${painelApostas(calc)}`;
  else if (st.aba === "placar") corpo = `<p class="status">${statusLinha(calc)}</p>${placar(calc)}`;
  else corpo = abaMestre();
  $("#app").innerHTML = `<header class="topo"><h1>🦖 Corrida de Dinossauros</h1>
      <button class="btn mini" data-acao="telao" title="Abrir a pista em tela grande">📺</button></header>
    <select class="sel" data-acao="corrida">${opts}</select>
    <nav class="abas">${abas}</nav>${corpo}`;
}

// ---------- eventos ----------
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-acao]");
  if (!b || b.tagName === "SELECT" || b.tagName === "INPUT") return;
  const a = b.dataset.acao, m = b.dataset.m;
  if (a !== "reiniciar" && !a.startsWith("apagar")) st.confirmar = null;
  try {
    switch (a) {
      case "aba": st.aba = b.dataset.v; break;
      case "modo": st.modo = +b.dataset.v; break;
      case "montar": await montar(m); break;
      case "desmontar": await desmontar(); break;
      case "rolar": await rolarMeu(); break;
      case "rolarini": await rolarIniMeu(); break;
      case "inipor": await iniPor(m); break;
      case "digitarini": { const v = document.querySelector(`[data-dgi="${m}"]`)?.value; if (v === "" || isNaN(+v)) OBR.notification?.show?.("Digite a iniciativa total.", "WARNING"); else await iniPor(m, +v); break; }
      case "comecar": await comecarTrechos(); break;
      case "largada": await largada(); break;
      case "avancar": b.disabled = true; await avancar(); break;
      case "voltar": await voltarTrecho(); break;
      case "reiniciar": if (st.confirmar === "reiniciar") { st.confirmar = null; await reiniciar(); } else st.confirmar = "reiniciar"; break;
      case "aj": await ajustar(m, b.dataset.oq); break;
      case "rolarpor": await rolarPor(m); break;
      case "digitar": await digitarRolagem(m, +document.querySelector(`[data-dg="${m}"]`)?.value, document.querySelector(`[data-dgch="${m}"]`)?.checked); break;
      case "rolartodos": for (const c of calcular(st.mesa, st.jog, verId()).pendentes) await rolarPor(c.mid); break;
      case "tirar": await tirar(m); break;
      case "pv": await mudarPV(m, +b.dataset.v); break;
      case "ataque": st.ataque = m; break;
      case "ataque-cancela": st.ataque = null; break;
      case "atacar": await atacar(m, b.dataset.alvo); break;
      case "telao": abrirTelao(false); break;
      case "atq": await alternarAtaques(); break;
      case "mapa": await escolherMapa(); break;
      case "img-todas": await escolherImagens(); break;
      case "img-esp": await escolherImagens(b.dataset.e); break;
      case "img-tirar": { const e = b.dataset.e; await salvarMesa((mesa) => { if (mesa.imgs) delete mesa.imgs[e]; }); break; }
      case "mapa-tirar": await salvarMesa((mesa) => { delete mesa.mapa; }); break;
      case "apostar": await apostar($("#apM").value, Math.floor(+$("#apV").value || 0), oddsDe(calcular(st.mesa, st.jog, verId()))[$("#apM").value]); break;
      case "cancelar-aposta": await cancelarAposta(+b.dataset.i); break;
      case "telao-todos": abrirTelao(true); break;
      case "fechar": OBR.modal.close(MODAL_ID); break;
      case "ver": st.ver = b.dataset.c; st.verManual = true; st.aba = "pista"; break;
      case "ativar": { const c = b.dataset.c; await salvarMesa((mesa) => { mesa.ativa = c; }); st.ver = c; st.verManual = false; break; }
      case "apagar": { const c = b.dataset.c; if (st.confirmar === `apagar:${c}`) { st.confirmar = null; await apagarCorrida(c); } else st.confirmar = `apagar:${c}`; break; }
    }
  } catch (e) { console.error(e); OBR.notification?.show?.(`Corrida: ${e.message || e}`, "ERROR"); }
  render();
});

document.addEventListener("input", (ev) => { if (ev.target.id === "apM") st.apM = ev.target.value; if (ev.target.id === "apV") st.apV = ev.target.value; });
document.addEventListener("change", async (ev) => {
  const el = ev.target;
  if (el.dataset.dg || el.dataset.dgch || el.dataset.dgi) return; // valor digitado pelo mestre: só vale ao tocar em OK

  if (el.id === "apM") st.apM = el.value;
  if (el.id === "apV") st.apV = el.value;
  try {
    if (el.dataset.acao === "corrida") { st.ver = el.value; st.verManual = el.value !== st.mesa.ativa; el.blur(); }
    else if (el.dataset.acao === "designar") { await designar(el.dataset.m, el.value); el.blur(); }
    else if (el.dataset.acao === "modpnj") { await modPNJ(el.dataset.m, el.value); }
    else if (el.dataset.campo === "mapa") { const v = el.value.trim(); await salvarMesa((mesa) => { if (/^https:\/\//.test(v)) mesa.mapa = v; else delete mesa.mapa; }); }
    else if (el.dataset.campo === "nome") await salvarEu((eu) => { eu.nome = el.value.trim().slice(0, 30) || st.eu.nome; });
    else if (el.dataset.campo === "mod") await salvarEu((eu) => { eu.mod = Math.max(-5, Math.min(20, +el.value || 0)); });
    else if (el.dataset.campo === "iniB") await salvarEu((eu) => { eu.iniB = Math.max(-5, Math.min(15, +el.value || 0)); });
  } catch (e) { console.error(e); }
  render();
});
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter") return;
  if (ev.target.dataset?.dg) document.querySelector(`[data-acao=digitar][data-m="${ev.target.dataset.dg}"]`)?.click();
  if (ev.target.dataset?.dgi) document.querySelector(`[data-acao=digitarini][data-m="${ev.target.dataset.dgi}"]`)?.click();
});
// Ao sair de um campo, redesenha depois: se redesenhasse na hora, o botão clicado logo em seguida sumiria antes do clique.
document.addEventListener("focusout", (ev) => { if (ev.relatedTarget?.closest?.("[data-acao]")) return; setTimeout(() => { if (st.rendPendente) render(); }, 250); });
document.addEventListener("submit", async (ev) => {
  if (ev.target.id !== "nova") return;
  ev.preventDefault();
  const f = ev.target;
  const n = new FormData(f).getAll("m").length + (new FormData(f).get("nm_nome") ? 1 : 0);
  if (n < 2) { OBR.notification.show("Escolha pelo menos 2 corredores.", "WARNING"); return; }
  if (n > MAX_CORREDORES) { OBR.notification.show(`No máximo ${MAX_CORREDORES} corredores.`, "WARNING"); return; }
  await criarCorrida(f);
  document.activeElement?.blur?.();
  render();
});

/** Puxa nome e Adestrar Animais da ficha do DiceCloud (se o jogador carregou a ficha na extensão DiceCloud). */
async function sincronizarFicha() {
  try {
    const f = await lerFicha();
    if (!f) { st.fichaMsg = "sem"; render(); return; }
    st.ficha = f;
    const atual = (await OBR.room.getMetadata())[kJog(st.eu.id)] || {};
    if ((f.mod != null && atual.mod !== f.mod) || (f.nome && atual.nome !== f.nome) || (f.ini != null && atual.iniB !== f.ini)) {
      await salvarEu((eu) => { if (f.mod != null) eu.mod = f.mod; if (f.nome) eu.nome = f.nome; if (f.ini != null) eu.iniB = f.ini; });
    }
    render();
  } catch (e) { console.warn("[Corrida] ficha", e); st.fichaMsg = "erro"; render(); }
}

// Rolagem em destaque por cima do telão (o Dice+ fica por baixo da tela cheia do Owlbear)
let dadoTimer;
function mostrarDado(t) {
  let el = document.getElementById("dadoTela");
  if (!el) { el = document.createElement("div"); el.id = "dadoTela"; document.body.appendChild(el); }
  el.className = `dado-tela ${t.ok ? "ok" : "erro"}`;
  el.style.setProperty("--cor", t.cor || "#888");
  el.innerHTML = `<div class="dt-quem">${t.img ? `<span class="ico g foto" style="--cor:${esc(t.cor || "#888")}"><img src="${esc(t.img)}" alt=""></span>` : `<span class="ico g"><span class="emo">${t.ico || "🎲"}</span></span>`} ${esc(t.quem)}</div><div class="dt-d20"><svg viewBox="0 0 100 100"><polygon points="50,4 93,28 93,72 50,96 7,72 7,28"/></svg><b>?</b></div><div class="dt-txt"></div>`;
  const b = el.querySelector("b");
  let n = 0;
  clearInterval(el._giro); clearTimeout(dadoTimer);
  el._giro = setInterval(() => { b.textContent = 1 + Math.floor(Math.random() * 20); if (++n > 10) { clearInterval(el._giro); b.textContent = t.dado ?? t.num; el.querySelector(".dt-txt").textContent = t.txt; el.classList.add("pronto"); } }, 70);
  dadoTimer = setTimeout(() => el.remove(), 5000);
}

function aplicar(meta) {
  st.meta = meta;
  const { mesa, jog } = lerSala(meta);
  // jogador que o mestre pôs numa montaria mas ainda não abriu a extensão: usa o nome do Owlbear
  for (const p of st.festa || []) if (!jog[p.id]) jog[p.id] = { nome: p.name, mod: 0, esc: {}, r: {} };
  st.mesa = mesa; st.jog = jog;
  render();
}

OBR.onReady(async () => {
  const [id, nome, papel] = await Promise.all([OBR.player.getId(), OBR.player.getName(), OBR.player.getRole()]);
  st.eu = { id, nome, gm: papel === "GM" };
  document.body.classList.toggle("gm", st.eu.gm);
  if (TELAO) document.body.classList.add("modo-telao");
  OBR.player.onChange((p) => { st.eu.nome = p.name; const gm = p.role === "GM"; if (gm !== st.eu.gm) { st.eu.gm = gm; render(); } });
  st.festa = await OBR.party.getPlayers();
  if (!st.eu.gm && !TELAO) sincronizarFicha();
  OBR.party.onChange(async (ps) => { st.festa = ps; aplicar(await OBR.room.getMetadata()); });
  aplicar(await OBR.room.getMetadata());
  OBR.room.onMetadataChange(aplicar);
  if (TELAO) OBR.broadcast.onMessage(CANAL_LOG, (e) => { if (e.data?.tela) mostrarDado(e.data.tela); });
});
