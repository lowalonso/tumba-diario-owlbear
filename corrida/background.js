// Roda para todos na sala, mesmo com o painel fechado:
// - abre a pista em tela grande quando o mestre manda;
// - avisa o cavaleiro quando abre um trecho novo e ele precisa rolar.
import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3";
import { CANAL_TELAO, MODAL_ID } from "./dados.js?v=1.0.23";
import { lerSala, calcular, listaCorridas } from "./logica.js?v=1.0.23";

const BASE = new URL("./index.html", location.href).href;
let visto = {};

OBR.onReady(async () => {
  OBR.broadcast.onMessage(CANAL_TELAO, async (e) => {
    if (e.data?.fechar) return OBR.modal.close(MODAL_ID).catch(() => {});
    if (!e.data?.abrir) return;
    try { await OBR.modal.close(MODAL_ID); } catch { /* não estava aberto */ }
    await OBR.modal.open({ id: MODAL_ID, url: `${BASE}?telao=1&c=${encodeURIComponent(e.data.c || "")}&v=1.0.23`, width: 1100, height: 700 });
  });

  const eu = await OBR.player.getId();
  const verificar = (meta) => {
    const { mesa, jog } = lerSala(meta);
    for (const d of listaCorridas(mesa)) {
      const r = mesa.runs?.[d.id];
      if (!r || r.est !== "corre") continue;
      const calc = calcular(mesa, jog, d.id);
      const c = calc.corredores.find((x) => x.pid === eu);
      // avisa uma vez quando começa a iniciativa e quando chega a vez deste jogador
      const minhaVez = c && calc.vez === c;
      const chave = `${d.id}:${r.n}:${r.t}:${calc.faseIni ? "ini" : minhaVez ? "vez" : "-"}`;
      if (visto[d.id] === chave) continue;
      const primeira = visto[d.id] === undefined;
      visto[d.id] = chave;
      if (primeira && r.t > 0) continue; // acabou de abrir a sala: não avisa trecho antigo
      if (!c || c.foraEm != null) continue;
      if (calc.faseIni && !c.ini) OBR.notification.show("🏁 Largada! Role a iniciativa do seu cavaleiro na Corrida.", "INFO");
      else if (minhaVez) OBR.notification.show(`🏁 Trecho ${r.t + 1}: ${calc.nomes[r.t]}. É a sua vez! ${calc.combate ? "Ataque, se quiser, e role" : "Role"} Adestrar Animais.`, "INFO");
    }
  };
  verificar(await OBR.room.getMetadata());
  OBR.room.onMetadataChange(verificar);
});
