// Regras da corrida, sem Owlbear: dá para testar no Node.
import { TIPOS, MONTARIAS, CORRIDAS, TRECHOS, K_MESA, ID, ESPECIE_INFO, MAX_JOGADORES, IMG_COMMONS } from "./dados.js?v=1.0.23";

export const d20 = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % 20) + 1;
};

export function rolarDados(expr) {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(expr).replace(/\s/g, ""));
  if (!m) return { total: 0, txt: expr };
  const n = +m[1], f = +m[2], b = +(m[3] || 0);
  const ds = Array.from({ length: n }, () => (crypto.getRandomValues(new Uint32Array(1))[0] % f) + 1);
  return { total: Math.max(0, ds.reduce((s, x) => s + x, 0) + b), txt: `[${ds.join(", ")}]${b ? (b > 0 ? "+" : "") + b : ""}` };
}

export const mesaVazia = () => ({ ativa: "quatro", runs: {}, extra: [], montExtra: {} });
export const runVazio = (n = 1) => ({ n, est: "prep", t: 0, dono: {}, aj: {}, rol: {}, pv: {}, fora: {}, mod: {} });

export function lerSala(meta) {
  const mesa = { ...mesaVazia(), ...(meta?.[K_MESA] || {}) };
  const jog = {};
  for (const [k, v] of Object.entries(meta || {})) if (k.startsWith(`${ID}/j/`) && v) jog[k.slice(ID.length + 3)] = v;
  return { mesa, jog };
}

export const listaCorridas = (mesa) => [...CORRIDAS, ...(mesa.extra || [])];
export const corridaDef = (mesa, id) => listaCorridas(mesa).find((c) => c.id === id) || CORRIDAS[0];
export const montaria = (mesa, id) => {
  const m = mesa.montExtra?.[id] || MONTARIAS[id];
  if (!m) return null;
  const tipo = m.ficha ? { ...(TIPOS[m.tipo] || TIPOS.outro), ...m.ficha } : TIPOS[m.tipo] || TIPOS.outro;
  const esp = especie(m);
  const info = ESPECIE_INFO[esp] || {};
  return { id, ...m, t: tipo, icone: m.icone || tipo.icone, esp, patas: m.patas || info.patas || 4, curio: m.curio || info.curio || [], img: mesa.imgs?.[id] || mesa.imgs?.[esp] || IMG_COMMONS[id]?.url || IMG_PADRAO(id) || IMG_PADRAO(esp) || "" };
};

/** Espécies com imagem própria (a chave casa com o nome do arquivo escolhido no Owlbear). */
export const ESPECIES = {
  tiranossauro: { nome: "Tiranossauro", re: /tyranno|t.?rex|tiranos/i },
  alossauro: { nome: "Alossauro", re: /allosaur|alossaur/i },
  triceratopo: { nome: "Tricerátopo", re: /tricer/i },
  deinonico: { nome: "Deinônico", re: /deinon|raptor/i },
  hadrossauro: { nome: "Hadrossauro", re: /hadro|parasaur|iguanod|duck|pato/i },
  dimetrodonte: { nome: "Dimetrodonte", re: /dimetro/i },
  dilofossauro: { nome: "Dilofossauro", re: /diloph|dilof/i },
  utahraptor: { nome: "Utahraptor", re: /utah/i },
  espinossauro: { nome: "Espinossauro", re: /spino|espino/i },
  anquilossauro: { nome: "Anquilossauro", re: /ankylo|anquilo/i },
  estegossauro: { nome: "Estegossauro", re: /stego|estego/i },
};
export function especie(m) {
  if (m.esp) return m.esp;
  const txt = `${m.nota || ""} ${m.nome || ""}`;
  for (const k of ["anquilossauro", "estegossauro"]) if (ESPECIES[k].re.test(txt)) return k;
  return m.tipo === "outro" ? "anquilossauro" : m.tipo;
}
// Imagens que já vêm com a extensão (pasta img/), por montaria ou por espécie.
const IMG_EMBUTIDAS = new Set(["tiranossauro", "alossauro", "triceratopo", "deinonico", "hadrossauro", "dimetrodonte", "anquilossauro", "estegossauro", "zongo", "trovao", "marcadorsal", "esmaga", "pestinha", "honker", "escotilhas", "mandibula", "ubtao", "chifre", "rocha", "brasa", "tesouro", "grung", "casco", "suculenta", "placa", "banana", "bico", "sopro", "princesa", "garra", "faisca", "almumit", "catatau"]);
export const IMG_PADRAO = (k) => (IMG_EMBUTIDAS.has(k) ? new URL(`./img/${k}.png?v=1.0.23`, import.meta.url).href : "");
const norm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Casa uma lista de imagens ({nome, url}) pelo nome do arquivo: primeiro o nome de uma montaria, depois a espécie. */
export function casarImagens(imgs, mesa = {}) {
  const out = {};
  const monts = { ...MONTARIAS, ...(mesa.montExtra || {}) };
  for (const { nome, url } of imgs) {
    const n = norm(nome);
    const mid = Object.keys(monts).find((id) => norm(monts[id].nome) === n || id === n);
    if (mid) { out[mid] = url; continue; }
    for (const [k, e] of Object.entries(ESPECIES)) if (!out[k] && (e.re.test(n) || norm(e.nome) === n)) { out[k] = url; break; }
  }
  return out;
}
export const nomesTrechos = (def) => Array.from({ length: def.trechos || 8 }, (_, i) => def.nomesTrechos?.[i] || TRECHOS[i]?.nome || `Trecho ${i + 1}`);
export const chaveRun = (defId, run) => `${defId}:${run.n}`;

/** Resultado de uma rolagem. roll = [d1, d2, modo(0 normal,1 vant,2 desv), mod, chicote, pvBaixo, t]; aj = [bônus do mestre, 'v'|'d'|'', anulado-até] */
export function avaliar(roll, aj, mt) {
  const [d1, d2, m, mod, ch, pd] = roll;
  const [b = 0, am = ""] = aj || [];
  const a = (m === 1 || ch ? 1 : 0) + (am === "v" ? 1 : 0);
  const d = (m === 2 ? 1 : 0) + (am === "d" ? 1 : 0) + (pd ? 1 : 0);
  const modo = a && d ? 0 : a ? 1 : d ? 2 : 0;
  const dado = modo === 1 ? Math.max(d1, d2) : modo === 2 ? Math.min(d1, d2) : d1;
  const total = dado + mod + b;
  const cd = mt.t.cd;
  let ganho, res;
  if (total >= cd) { ganho = mt.t.d[1]; res = "sucesso"; }
  else if (cd - total >= 5) { ganho = 0; res = "falha5"; }
  else { ganho = mt.t.d[0]; res = "falha"; }
  const louco = !!ch && mt.t.louco && res === "falha5";
  return { d1, d2, modo, dado, mod, b, total, cd, ganho: louco ? 0 : ganho, res: louco ? "louco" : res, ch: !!ch, pd: !!pd, nat: dado };
}

/** Quem monta cada montaria: o mestre pode designar; senão, o primeiro jogador que escolheu. */
export function donos(def, run, jog, temCav = () => false) {
  const out = {};
  const pedidos = {};
  for (const [pid, j] of Object.entries(jog)) {
    const e = j.esc?.[def.id];
    if (e && def.montarias.includes(e[0]) && !temCav(e[0])) (pedidos[e[0]] ||= []).push([e[1] || 0, pid]);
  }
  const usados = new Set();
  for (const mid of def.montarias) {
    const d = run.dono?.[mid];
    if (d) { out[mid] = d; usados.add(d); }
  }
  for (const mid of def.montarias) {
    if (mid in out || run.dono?.[mid] === "") continue;
    const fila = (pedidos[mid] || []).sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((p) => !usados.has(p));
    if (fila[0]) { out[mid] = fila[0]; usados.add(fila[0]); }
  }
  return out;
}

/** Monta a corrida inteira: corredores, trechos, totais e posições. */
export function calcular(mesa, jog, defId) {
  const def = corridaDef(mesa, defId);
  const run = mesa.runs?.[def.id] || runVazio();
  const rk = chaveRun(def.id, run);
  const n = def.trechos || 8;
  const dono = donos(def, run, jog, (mid) => !!montaria(mesa, mid)?.cav);
  const corredores = def.montarias.map((mid) => {
    const mt = montaria(mesa, mid);
    if (!mt) return null;
    const pid = dono[mid] || null;
    const j = pid ? jog[pid] : null;
    const nomeCav = j ? (j.nome || "Jogador") : run.dono?.[mid] === "" ? "" : mt.cav;
    const ativo = !!(pid || mt.cav) && run.dono?.[mid] !== "";
    const pvMax = mt.t.pv;
    const pv = run.pv?.[mid] ?? pvMax;
    const trechos = [];
    let total = 0, foraEm = run.fora?.[mid] ?? null, motivo = foraEm != null ? "mestre" : "";
    for (let i = 0; i < n; i++) {
      if (foraEm != null && i >= foraEm) { trechos.push({ fora: true }); continue; }
      const aj = run.aj?.[mid]?.[i];
      const x = aj?.[2] || 0;
      let roll = j?.r?.[rk]?.[i];
      let quem = "jogador";
      if (!roll || (roll[6] || 0) <= x) { roll = run.rol?.[mid]?.[i]; quem = "mestre"; }
      if (roll && (roll[6] || 0) <= x) roll = null;
      if (!roll) { trechos.push({ pendente: true, aj }); continue; }
      const r = avaliar(roll, aj, mt);
      r.quem = quem;
      r.aj = aj;
      total += r.ganho;
      r.acum = total;
      trechos.push(r);
      if (r.res === "louco") { foraEm = i + 1; motivo = "louco"; }
    }
    // iniciativa do cavaleiro: [d20, bônus, quando]; a do mestre (rolada ou digitada) vale se for mais nova
    const iJ = j?.ini?.[rk], iM = run.ini?.[mid];
    const iv = iJ && (!iM || (iJ[2] || 0) > (iM[2] || 0)) ? iJ : iM;
    const ini = iv ? { d: iv[0], b: iv[1] || 0, total: iv[0] + (iv[1] || 0) } : null;
    return { mid, mt, pid, nomeCav, ativo, pv, pvMax, trechos, total, foraEm, motivo, ini, mod: j ? (+j.mod || 0) : (run.mod?.[mid] ?? mt.mod ?? 0) };
  }).filter(Boolean);
  const correndo = corredores.filter((c) => c.ativo);
  const ordem = [...correndo].sort((a, b) => (a.foraEm != null) - (b.foraEm != null) || b.total - a.total);
  let pos = 0, ult = null;
  ordem.forEach((c, i) => { if (ult === null || c.total !== ult.total || (c.foraEm != null) !== (ult.foraEm != null)) pos = i + 1; c.pos = pos; ult = c; });
  const maxHi = Math.max(15, ...correndo.map((c) => c.mt.t.d[1]));
  const comprimento = maxHi * n;
  const faseIni = false; // a iniciativa agora é rolada sozinha na largada (corridas antigas com fase "ini" são acertadas pelo mestre)
  const pendentes = run.est === "corre" && !faseIni ? correndo.filter((c) => c.trechos[run.t]?.pendente) : [];
  // ordem de turnos: iniciativa maior primeiro (empate: maior bônus); quem não tem iniciativa fica no fim
  const ordemIni = [...correndo].sort((a, b) => (b.ini ? 1 : 0) - (a.ini ? 1 : 0) || (b.ini?.total ?? 0) - (a.ini?.total ?? 0) || (b.ini?.b ?? 0) - (a.ini?.b ?? 0));
  const pendIni = faseIni ? correndo.filter((c) => !c.ini && c.foraEm == null) : [];
  const vez = run.est === "corre" && !faseIni ? ordemIni.find((c) => c.foraEm == null && c.trechos[run.t]?.pendente) || null : null;
  return { combate: !!(def.livre || run.atq), def, run, rk, n, corredores, correndo, ordem, comprimento, pendentes, faseIni, ordemIni, pendIni, vez, nomes: nomesTrechos(def) };
}

/** Rolagem automática de um PNJ (ou de um jogador ausente) no trecho t. */
export function rolagemAuto(c, calc, { npc = true } = {}) {
  const lider = calc.ordem[0];
  const atras = lider && lider !== c && lider.total - c.total;
  let ch = 0;
  if (npc && atras > 0) ch = Math.random() < (c.mt.t.louco ? 0.15 : 0.3) ? 1 : 0;
  return [d20(), d20(), 0, c.mod, ch, desvCombate(c, calc), Date.now()];
}

/** Desvantagem de combate no trecho atual: 1 = metade dos PV ou menos, 2 = foi atingido no trecho anterior. Não acumula. */
export function desvCombate(c, calc, t = calc.run.t) {
  if (!calc.combate) return 0;
  if (c.pv <= c.pvMax / 2) return 1;
  return calc.run.hit?.[c.mid] === t - 1 ? 2 : 0;
}
export function motivoDesv(pd) {
  return pd === 2 ? "desvantagem: atingido no trecho anterior" : pd ? "desvantagem: dinossauro ferido (metade dos PV)" : "";
}

export function textoRolagem(r) {
  const dados = r.modo === 0 ? `${r.d1}` : `${r.modo === 1 ? "vant." : "desv."} [${r.d1}, ${r.d2}]`;
  const partes = [dados, r.mod ? `${r.mod > 0 ? "+" : ""}${r.mod}` : "", r.b ? `${r.b > 0 ? "+" : ""}${r.b} mestre` : ""].filter(Boolean).join(" ");
  const res = { sucesso: "sucesso", falha: "falha", falha5: "falha por 5+", louco: "chicote: o dinossauro enlouqueceu!" }[r.res];
  return `${partes} = ${r.total} vs CD ${r.cd}: ${res}, +${r.ganho} pés`;
}

/** Posição no começo do trecho t (antes de qualquer rolagem dele), para a distância não mudar quando alguém rola primeiro. */
const posInicio = (c, t) => c.trechos.slice(0, t).reduce((s, x) => s + (x?.ganho || 0), 0);
/** Pares que podem se atacar (prova livre): a até 15 pés um do outro no começo do trecho atual. */
export function alvosPerto(calc, c) {
  if (!calc.combate) return [];
  const t = calc.run.est === "corre" ? calc.run.t : calc.n;
  const p = posInicio(c, t);
  return calc.correndo.filter((o) => o !== c && o.foraEm == null && c.foraEm == null && Math.abs(posInicio(o, t) - p) <= 15);
}

/** Chance de vitória de cada corredor, simulando a corrida (para as odds das apostas). */
export function chances(calc, sims = 1500) {
  const rs = calc.correndo.filter((c) => c.foraEm == null);
  const v = Object.fromEntries(rs.map((c) => [c.mid, 0]));
  if (!rs.length) return v;
  for (let s = 0; s < sims; s++) {
    let melhor = -1, ganhadores = [];
    for (const c of rs) {
      let tot = 0;
      for (let i = 0; i < calc.n; i++) {
        const t = Math.floor(Math.random() * 20) + 1 + c.mod;
        tot += t >= c.mt.t.cd ? c.mt.t.d[1] : c.mt.t.cd - t >= 5 ? 0 : c.mt.t.d[0];
      }
      if (tot > melhor) { melhor = tot; ganhadores = [c.mid]; } else if (tot === melhor) ganhadores.push(c.mid);
    }
    for (const g of ganhadores) v[g] += 1 / ganhadores.length;
  }
  for (const k in v) v[k] /= sims;
  return v;
}
/** Odds "x para 1" com margem da casa de apostas. */
export const odd = (p) => (!p || p < 0.01 ? 20 : Math.max(0.5, Math.min(20, Math.round((0.85 / p - 1) * 2) / 2)));
export const oddTxt = (o) => `${String(o).replace(".", ",")} para 1`;

/** Resultado das apostas de uma corrida encerrada. */
export function resultadoApostas(calc, jog) {
  const venc = new Set(calc.ordem.filter((c) => c.pos === 1 && c.foraEm == null).map((c) => c.mid));
  const out = [];
  for (const [pid, j] of Object.entries(jog)) {
    const ap = j.ap?.[calc.rk];
    if (!ap?.length) continue;
    let apostado = 0, recebe = 0;
    const itens = ap.map(([mid, valor, o]) => {
      apostado += valor;
      const ganhou = calc.run.est === "fim" && venc.has(mid);
      if (ganhou) recebe += Math.floor(valor * (o + 1));
      return { mid, valor, o, ganhou };
    });
    out.push({ pid, nome: j.nome || "Jogador", apostado, recebe, itens });
  }
  return out;
}

// ---------- cartões estilo Super Trunfo ----------
const media = (dano) => { const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(dano).replace(/\s/g, "")); return m ? (+m[1] * (+m[2] + 1)) / 2 + +(m[3] || 0) : 0; };
const brutos = (t) => ({ vel: (t.d[0] + t.d[1]) / 2, atk: t.atk + media(t.dano), def: t.pv * (1 + (t.ca - 12) * 0.1) });
let faixas = null;
/** Velocidade, ataque e defesa de 0 a 1, comparando com todos os dinossauros da extensão. */
export function atributos(mt, mesa = {}) {
  if (!faixas) {
    const todos = Object.keys(MONTARIAS).map((id) => brutos(montaria({}, id).t));
    faixas = Object.fromEntries(["vel", "atk", "def"].map((k) => [k, [Math.min(...todos.map((x) => x[k])), Math.max(...todos.map((x) => x[k]))]]));
  }
  const b = brutos(mt.t);
  return Object.fromEntries(Object.entries(b).map(([k, v]) => { const [lo, hi] = faixas[k]; return [k, Math.max(0.08, Math.min(1, 0.15 + (0.85 * (v - lo)) / (hi - lo || 1)))]; }));
}
/** Quantos jogadores já estão nesta prova e se ainda cabe mais um. */
export function vagasJogadores(calc, pid) {
  const n = calc.corredores.filter((c) => c.pid && c.pid !== pid).length;
  return { n, max: MAX_JOGADORES, cabe: n < MAX_JOGADORES };
}
