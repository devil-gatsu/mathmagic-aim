/* MathMagic Aim Pro — soltura automática no modo Drag (mundo MAIN).
   O jogador clica e arrasta normalmente. Quando a força REAL da cena chega na
   força calculada, o botão é "solto" pelo script e o tiro sai.
   Só age enquanto trajectory.js mantém o alvo armado (turno próprio, alvo
   marcado, solução atual e partida sem outros humanos). */
(() => {
  "use strict";
  if (window.__MMA_DRAG_RELEASE_V1__) return;
  window.__MMA_DRAG_RELEASE_V1__ = true;
  const CHANNEL = "__MMA_DRAG_V1__";
  const ARM_TTL = 120; // ms sem renovação = desarmado
  const EXACT = 0.3; // erro ideal, em pontos de força
  const ACCEPT = 1; // acima disto não solta: espera nova passagem
  const finite = Number.isFinite;
  let armed = null,
    drag = null;

  window.addEventListener("message", (e) => {
    const m = e.data;
    if (e.source !== window || e.origin !== location.origin) return;
    if (m?.channel !== CHANNEL || !finite(m.power)) return;
    if (m.power < 1 || m.power > 100) return;
    armed = { power: m.power, at: performance.now() };
  });

  function power() {
    try {
      const v = window.__GBW_CAMERA_HOOK_CORE_V29__?.scene?.()?.power;
      return finite(v) ? v : null;
    } catch {
      return null;
    }
  }
  function send(kind, x, y) {
    const up = kind === "up";
    const init = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x + drag.screenDx,
      screenY: y + drag.screenDy,
      movementX: x - drag.sentX,
      movementY: y - drag.sentY,
      buttons: up ? 0 : 1,
    };
    drag.sentX = x;
    drag.sentY = y;
    const target = drag.target.isConnected ? drag.target : document;
    target.dispatchEvent(
      new PointerEvent("pointer" + kind, {
        ...init,
        button: up ? 0 : -1,
        pointerId: drag.pointerId,
        pointerType: drag.pointerType,
        isPrimary: true,
      }),
    );
    // No toque, o navegador não gera mousemove/mouseup durante o gesto.
    if (drag.pointerType === "touch") return;
    target.dispatchEvent(new MouseEvent("mouse" + kind, { ...init, button: 0 }));
  }
  function release(goal) {
    const got = power();
    send("up", drag.sentX, drag.sentY);
    drag = null;
    console.info("[MathMagic Drag] alvo", goal, "| solto em", got);
  }
  // Num arraste rápido a barra pula o alvo entre dois quadros. Reposiciona o
  // ponteiro dentro do trecho percorrido até a força lida bater com o alvo.
  function settle(from, to, goal) {
    let lo = { t: 0, p: from.p },
      hi = { t: 1, p: to.p },
      best = { t: 1, p: to.p };
    const at = (t) => [
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
    ];
    for (let i = 0; i < 10 && Math.abs(best.p - goal) > EXACT; i++) {
      // Alterna interpolação e bisseção para convergir em curva não linear.
      const k = i % 2 ? 0.5 : (goal - lo.p) / (hi.p - lo.p);
      const t = lo.t + (hi.t - lo.t) * k;
      send("move", ...at(t));
      const p = power();
      if (p === null) break;
      if (Math.abs(p - goal) < Math.abs(best.p - goal)) best = { t, p };
      if (p < goal === lo.p < goal) lo = { t, p };
      else hi = { t, p };
      if (lo.p === hi.p) break;
    }
    send("move", ...at(best.t));
    const now = power();
    if (now !== null && Math.abs(now - goal) <= ACCEPT) return true;
    send("move", to.x, to.y);
    return false;
  }
  function tick(run) {
    if (drag !== run) return;
    requestAnimationFrame(() => tick(run));
    const p = power();
    if (p === null) return;
    const cur = { x: run.x, y: run.y, p };
    // scene.power pode guardar a força do tiro anterior: só vale depois de
    // mudar neste arraste (ou se já começou zerada).
    if (!run.live) {
      if (p === run.start) return;
      run.live = true;
    }
    const prev = run.prev;
    run.prev = cur;
    if (!armed || performance.now() - armed.at > ARM_TTL) return;
    const goal = armed.power;
    if (Math.abs(p - goal) <= EXACT) return release(goal);
    if (!prev || prev.p < goal === p < goal) return;
    if (settle(prev, cur, goal)) release(goal);
  }

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isTrusted || e.button !== 0 || !e.isPrimary) return;
      if (e.target?.closest?.("#mathmagic-hud,input,textarea,select,[contenteditable=true]"))
        return;
      const start = power();
      if (start === null) return;
      const pos = { x: e.clientX, y: e.clientY };
      drag = {
        ...pos,
        target: e.target,
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        screenDx: e.screenX - e.clientX,
        screenDy: e.screenY - e.clientY,
        sentX: pos.x,
        sentY: pos.y,
        start,
        live: start === 0,
        prev: start === 0 ? { ...pos, p: 0 } : null,
      };
      const run = drag;
      requestAnimationFrame(() => tick(run));
    },
    true,
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!e.isTrusted || !drag || e.pointerId !== drag.pointerId) return;
      drag.x = drag.sentX = e.clientX;
      drag.y = drag.sentY = e.clientY;
    },
    true,
  );
  // Soltar manualmente continua funcionando como no jogo.
  const cancel = (e) => {
    if (e.isTrusted) drag = null;
  };
  window.addEventListener("pointerup", cancel, true);
  window.addEventListener("pointercancel", cancel, true);
  window.addEventListener("blur", cancel);
})();
