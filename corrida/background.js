// Roda para todos na sala, mesmo com o painel fechado:
// - abre a pista em tela grande quando o mestre manda;
// - avisa o cavaleiro quando abre um trecho novo e ele precisa rolar.
import OBR from "https://esm.sh/@owlbear-rodeo/sdk@3";
import { CANAL_TELAO, MODAL_ID } from "./dados.js?v=1.0.11";
import { lerSala, calcular, listaCorridas } from "./logica.js?v=1.0.11";

const BASE = new URL("./index.html", location.href).href;
let visto = {};

OBR.onReady(async () => {
  OBR.broadcast.onMessage(CANAL_TELAO, async (e) => {
    if (e.data?.fechar) return OBR.modal.close(MODAL_ID).catch(() => {});
    if (!e.data?.abrir) return;
    try { await OBR.modal.close(MODAL_ID); } catch { /* não estava aberto */ }
    await OBR.modal.open({ id: MODAL_ID, url: `${BASE}?telao=1&c=${encodeURIComponent(e.data.c || "")}&v=1.0.11`, width: 1100, height: 700 });
  });

  const eu = await OBR.player.getId();
  const verificar = (meta) => {
    const { mesa, jog } = lerSala(meta);
    for (const d of listaCorridas(mesa)) {
      const r = mesa.runs?.[d.id];
      if (!r || r.est !== "corre") continue;
      const chave = `${d.id}:${r.n}:${r.t}`;
      if (visto[d.id] === chave) continue;
      const primeira = visto[d.id] === undefined;
      visto[d.id] = chave;
      if (primeira && r.t > 0) continue; // acabou de abrir a sala: não avisa trecho antigo
      const calc = calcular(mesa, jog, d.id);
      const c = calc.corredores.find((x) => x.pid === eu);
      if (c && c.foraEm == null && c.trechos[r.t]?.pendente) OBR.notification.show(`🏁 Trecho ${r.t + 1}: ${calc.nomes[r.t]}. Role Adestrar Animais na Corrida!`, "INFO");
    }
  };
  verificar(await OBR.room.getMetadata());
  OBR.room.onMetadataChange(verificar);
});
