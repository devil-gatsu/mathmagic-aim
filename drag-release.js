/* MathMagic Aim Pro — soltura automática no modo Drag (mundo MAIN).
   O jogador clica e arrasta normalmente. Quando a força chega na força
   calculada, o botão é "solto" pelo script e o tiro sai.
   A força é lida de duas formas, com a fonte travada no início do arraste:
   1) cena (scene.power do hook de câmera) — valor exato do jogo;
   2) barra vermelha nativa (.pgauge) — leitor de cor: a borda do
      preenchimento vermelho é comparada ao marcador do cálculo
      (left + largura × força/100); quando a borda atinge o marcador,
      a mesma soltura sintética é disparada. Vale como reserva quando
      scene.power não chega ou fica travado no tiro anterior.
   Só age enquanto trajectory.js mantém o alvo armado (turno próprio, alvo
   marcado, solução atual). */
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
    drag = null,
    gaugeEl = null;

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

  // ---- Leitor de cor da barra de força -------------------------------------
  // Acha a barra nativa visível (mesma regra do marcador em trajectory.js) e
  // mede a borda direita do preenchimento vermelho dentro dela.
  function findGauge() {
    try {
      if (gaugeEl?.isConnected) {
        const r = gaugeEl.getBoundingClientRect();
        if (r.width >= 70 && r.height >= 4) return gaugeEl;
      }
      gaugeEl = null;
      const found = [...document.querySelectorAll(".powerrow .pgauge, .pgauge")].find((el) => {
        const r = el.getBoundingClientRect();
        return r.width >= 70 && r.height >= 4 && getComputedStyle(el).visibility === "visible";
      });
      gaugeEl = found || null;
      return gaugeEl;
    } catch {
      return null;
    }
  }
  function rgbList(text) {
    const out = [];
    for (const m of String(text || "").matchAll(/rgba?\(([^)]+)\)/g)) {
      const n = m[1].split(",").map((x) => parseFloat(x));
      if (n.length >= 3 && n.slice(0, 3).every(finite)) out.push(n.slice(0, 3));
    }
    return out;
  }
  // Quão "vermelho" é o elemento: maior dominância do canal R sobre G/B.
  function redScore(cs) {
    let best = 0;
    for (const [r, g, b] of [...rgbList(cs.backgroundColor), ...rgbList(cs.backgroundImage)])
      if (r >= 110) best = Math.max(best, r - Math.max(g, b));
    return best;
  }
  // Retorna { pct, edge, left, width, score } ou null sem leitura.
  // pct = posição da borda vermelha na escala 0–100 da barra; a trajetória
  // desenha o marcador em left + width × força/100, então pct é diretamente
  // comparável à força calculada.
  function gaugeRead() {
    try {
      const gauge = findGauge();
      if (!gauge) return null;
      const gr = gauge.getBoundingClientRect();
      if (!(gr.width >= 70 && gr.height >= 4)) return null;
      let best = null;
      const consider = (pct, edge, score) => {
        if (!finite(pct) || !finite(edge) || score < 30) return;
        const w = Math.max(1, edge - gr.left);
        if (!best || score * w > best.score * best.w)
          best = { pct: Math.min(100, Math.max(0, pct)), edge, score, w };
      };
      // Preenchimento como elemento filho com largura/transform variável.
      for (const el of gauge.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (!(r.width >= 0 && r.width <= gr.width + 1 && r.height >= 2)) continue;
        if (r.left < gr.left - 1 || r.left > gr.left + 4) continue;
        if (r.top < gr.top - 2 || r.bottom > gr.bottom + 2) continue;
        consider(((r.right - gr.left) / gr.width) * 100, r.right, redScore(getComputedStyle(el)));
      }
      // Preenchimento como fundo vermelho dimensionado (background-size %).
      const cs = getComputedStyle(gauge),
        size = String(cs.backgroundSize || "").match(/^([\d.]+)%/);
      if (size) {
        const pct = parseFloat(size[1]);
        consider(pct, gr.left + (gr.width * pct) / 100, redScore(cs));
      }
      return best && { ...best, left: gr.left, width: gr.width };
    } catch {
      return null;
    }
  }
  // Leitura pela fonte travada do arraste atual.
  function read(run) {
    if (run.src === "scene") return power();
    if (run.src === "gauge") return gaugeRead()?.pct ?? null;
    return null;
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
    const run = drag,
      got = read(run);
    send("up", drag.sentX, drag.sentY);
    drag = null;
    const g = run.src === "gauge" ? gaugeRead() : null;
    console.info(
      "[MathMagic Drag] alvo", goal, "| solto em", got, "| fonte",
      run.src === "gauge" ? "barra vermelha" : "cena",
      g ? `| marcador em ${Math.round(g.left + (g.width * goal) / 100)}px, borda vermelha em ${Math.round(g.edge)}px` : "",
    );
  }
  // Num arraste rápido a barra pula o alvo entre dois quadros. Reposiciona o
  // ponteiro dentro do trecho percorrido até a força lida bater com o alvo.
  function settle(from, to, goal, run) {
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
      const p = read(run);
      if (p === null) break;
      if (Math.abs(p - goal) < Math.abs(best.p - goal)) best = { t, p };
      if (p < goal === lo.p < goal) lo = { t, p };
      else hi = { t, p };
      if (lo.p === hi.p) break;
    }
    send("move", ...at(best.t));
    const now = read(run);
    if (now !== null && Math.abs(now - goal) <= ACCEPT) return true;
    send("move", to.x, to.y);
    return false;
  }
  function tick(run) {
    if (drag !== run) return;
    requestAnimationFrame(() => tick(run));
    // Trava a fonte na primeira leitura viva deste arraste. scene.power pode
    // guardar a força do tiro anterior: só vale depois de mudar (ou se já
    // começou zerada). A barra vermelha só conta se estava ~zerada no clique
    // ou se a borda se moveu; barra que aparece já preenchida vale a partir
    // da primeira leitura (ela só se preenche durante um arraste).
    if (!run.src) {
      const n = power();
      if (n !== null && (run.liveN || n !== run.startN)) {
        run.src = "scene";
        run.liveN = true;
      } else {
        const v = gaugeRead();
        if (v && (run.startV === null || run.liveV || v.pct !== run.startV)) {
          run.src = "gauge";
          run.liveV = true;
          if (run.startV === null) run.startV = v.pct;
        }
      }
    }
    if (!run.src) return;
    const p = read(run);
    if (p === null) return;
    const cur = { x: run.x, y: run.y, p };
    const prev = run.prev;
    run.prev = cur;
    if (!armed || performance.now() - armed.at > ARM_TTL) return;
    const goal = armed.power;
    if (Math.abs(p - goal) <= EXACT) return release(goal);
    if (!prev || prev.p < goal === p < goal) return;
    if (settle(prev, cur, goal, run)) release(goal);
  }

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isTrusted || e.button !== 0 || !e.isPrimary) return;
      if (e.target?.closest?.("#mathmagic-hud,input,textarea,select,[contenteditable=true]"))
        return;
      const startN = power();
      // Barra presente mas ainda zerada no clique: vale como leitura 0.
      let startV = gaugeRead()?.pct ?? null;
      if (startV === null && findGauge()) startV = 0;
      if (startN === null && startV === null) return;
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
        startN,
        startV,
        liveN: startN === 0,
        liveV: startV !== null && startV <= 1,
        src: null,
        // Amostra inicial zerada: permite detectar a travessia do alvo já
        // no primeiro quadro de um arraste rápido.
        prev:
          startN === 0 || (startV !== null && startV <= 1)
            ? { ...pos, p: startN === 0 ? 0 : startV }
            : null,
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
