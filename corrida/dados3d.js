// Rolagens pelo Dice+ (dados 3D na mesa). Sem o Dice+ na sala, sorteia aqui mesmo.
import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3";
import { d20, rolarDados } from "./logica.js?v=1.0.21";

const SOURCE = "tumba-corrida";
const pendentes = new Map();
let pronto = false, semAte = 0, livresEm = 0, iniciado = false;

function iniciar() {
  if (iniciado) return;
  iniciado = true;
  OBR.broadcast.onMessage(`${SOURCE}/roll-result`, (e) => {
    const p = pendentes.get(e.data?.rollId);
    if (!p) return;
    livresEm = Date.now() + 1800;
    clearTimeout(p.timer); pendentes.delete(e.data.rollId);
    const r = e.data.result || {};
    if (p.bruto) return p.resolve(r);
    const ds = (r.groups || []).filter((g) => g.diceType === "d20").flatMap((g) => g.dice || []).map((x) => x.value).filter(Number.isFinite);
    p.resolve(ds.length ? ds : null);
  });
  OBR.broadcast.onMessage(`${SOURCE}/roll-error`, (e) => {
    const p = pendentes.get(e.data?.rollId);
    if (!p) return;
    if (/in progress|andamento/i.test(String(e.data.error || "")) && p.tentativas++ < 15) { setTimeout(p.enviar, 1200); return; }
    clearTimeout(p.timer); pendentes.delete(e.data.rollId); p.resolve(null);
  });
}

function temDicePlus() {
  if (pronto) return Promise.resolve(true);
  if (Date.now() < semAte) return Promise.resolve(false);
  return new Promise((resolve) => {
    const requestId = crypto.randomUUID();
    const fim = (ok) => { clearTimeout(t); sair(); pronto = ok; if (!ok) semAte = Date.now() + 30000; resolve(ok); };
    const sair = OBR.broadcast.onMessage("dice-plus/isReady", (e) => { if (e.data?.requestId === requestId && "ready" in e.data) fim(true); });
    const t = setTimeout(() => fim(false), 1000);
    OBR.broadcast.sendMessage("dice-plus/isReady", { requestId, timestamp: Date.now() }, { destination: "ALL" });
  });
}

/** Rola o d20 do teste. modo: 0 normal, 1 vantagem, 2 desvantagem. Devolve { d: [d1, d2], dicePlus }. */
export async function rolarTeste(modo, mod) {
  iniciar();
  if (OBR.isAvailable && (await temDicePlus())) {
    const espera = livresEm - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    const notacao = `${modo ? `2d20${modo === 1 ? "kh1" : "kl1"}` : "1d20"}${mod >= 0 ? "+" : "-"}${Math.abs(mod)}`;
    const ds = await new Promise((resolve) => {
      const rollId = crypto.randomUUID();
      const timer = setTimeout(() => { if (pendentes.delete(rollId)) resolve(null); }, 30000);
      const enviar = () => Promise.all([OBR.player.getId(), OBR.player.getName()]).then(([playerId, playerName]) =>
        OBR.broadcast.sendMessage("dice-plus/roll-request", {
          rollId, playerId, playerName, rollTarget: "everyone", diceNotation: notacao,
          showResults: false, timestamp: Date.now(), source: SOURCE,
        }, { destination: "ALL" }));
      pendentes.set(rollId, { timer, resolve, enviar, tentativas: 0 });
      enviar();
    });
    if (ds) return { d: modo ? [ds[0], ds[1] ?? ds[0]] : [ds[0], ds[0]], dicePlus: true };
  }
  const a = d20();
  return { d: modo ? [a, d20()] : [a, a], dicePlus: false };
}

/** Lê a ficha do DiceCloud que o jogador carregou na extensão DiceCloud (mesmo site, mesmo navegador). */
/** Bônus de iniciativa da ficha: o valor de iniciativa, se houver; senão o modificador de Destreza. */
function iniciativaDaFicha(f) {
  const num = (v) => (typeof v === "number" ? v : typeof v?.mod === "number" ? v.mod : typeof v?.modifier === "number" ? v.modifier : typeof v?.value === "number" ? v.value : null);
  let ini = num(f.initiative);
  if (ini != null) return ini;
  // no parser do DiceCloud a iniciativa vem em modifiers: [{ key: "initiative", value }]
  const lista = [...(Array.isArray(f.modifiers) ? f.modifiers : []), ...(Array.isArray(f.attributes) ? f.attributes : []), ...(Array.isArray(f.skills) ? f.skills : []), ...(Array.isArray(f.abilities) ? f.abilities : [])];
  const i = lista.find((x) => /initiative|iniciativa/i.test(`${x.key || ""} ${x.name || ""}`));
  if (i && (ini = num(i.mod ?? i.modifier ?? i.value)) != null) return ini;
  const d = lista.find((x) => /^dex|destreza/i.test(`${x.key || ""} ${x.name || ""}`)) || f.abilities?.dexterity || f.dexterity;
  if (!d) return null;
  const m = num(d.modifier ?? d.mod);
  if (m != null) return m;
  return typeof d.value === "number" ? Math.floor((d.value - 10) / 2) : typeof d === "number" ? Math.floor((d - 10) / 2) : null;
}
export async function lerFicha() {
  let cfg;
  try { cfg = JSON.parse(localStorage.getItem("dicecloud-roller/config")); } catch { return null; }
  if (!cfg?.link) return null;
  const dc = await import("/dicecloud-owlbear/dicecloud.js");
  const id = dc.extractCreatureId(cfg.link);
  if (!id) return null;
  const ficha = dc.parseCreature(JSON.parse(await dc.fetchCreatureText(id, cfg)));
  const ah = (ficha.skills || []).find((s) => /animal ?handling|adestrar|lidar com animais/i.test(`${s.key} ${s.name}`));
  return { nome: ficha.name || "", mod: ah ? ah.mod : null, vant: ah?.advantage > 0, ini: iniciativaDaFicha(ficha) };
}

/** Rola uma notação qualquer (ex.: "1d20+6", "2d12+3"). Devolve { total, d20, txt }. */
export async function rolarNotacao(notacao) {
  iniciar();
  if (OBR.isAvailable && (await temDicePlus())) {
    const espera = livresEm - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    const r = await new Promise((resolve) => {
      const rollId = crypto.randomUUID();
      const timer = setTimeout(() => { if (pendentes.delete(rollId)) resolve(null); }, 30000);
      const enviar = () => Promise.all([OBR.player.getId(), OBR.player.getName()]).then(([playerId, playerName]) =>
        OBR.broadcast.sendMessage("dice-plus/roll-request", {
          rollId, playerId, playerName, rollTarget: "everyone", diceNotation: notacao,
          showResults: false, timestamp: Date.now(), source: SOURCE,
        }, { destination: "ALL" }));
      pendentes.set(rollId, { timer, resolve, enviar, tentativas: 0, bruto: true });
      enviar();
    });
    if (r && Number.isFinite(r.totalValue)) {
      const v = (r.groups || []).filter((g) => g.diceType === "d20").flatMap((g) => g.dice || [])[0]?.value ?? null;
      const resumo = String(r.rollSummary || "");
      const corte = resumo.lastIndexOf(" = ");
      return { total: r.totalValue, d20: v, txt: corte > 0 ? resumo.slice(0, corte) : resumo || notacao };
    }
  }
  const m = /^(\d+)d20([+-]\d+)?$/.exec(notacao);
  if (m) { const v = d20(); return { total: v + +(m[2] || 0), d20: v, txt: `[${v}]${m[2] || ""}` }; }
  const r = rolarDados(notacao);
  return { total: r.total, d20: null, txt: r.txt };
}
