(() => {
  "use strict";
  let frame = null,
    at = 0,
    panel,
    overlay,
    status,
    enabled,
    target = null,
    match = null,
    cacheKey = "",
    result = null,
    lastSolve = 0,
    cursor = null,
    guide = null,
    hudInfo = null,
    lockButton = null,
    markButton = null,
    clearButton = null,
    lockedSlot = null,
    autoOffScene = null, // partida em que o jogador desligou a mira automática
    solveCost = 0,
    lastFired = null;
  const finite = Number.isFinite;
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const m = e.data;
    if (m?.channel === "__GBW_CAMERA_LIVE_V29__" && m.type === "camera_live") {
      frame = m.details;
      at = performance.now();
    }
  });
  let terrainCache = null,
    lastTerrainRequest = 0;
  function nakTerrain(c) {
    return valid(c) &&
      c.scenePlayers.find((p) => p.me)?.mobile === "nak" &&
      c.shot === "shot2" &&
      terrainCache?.sceneId === c.terrainSceneId &&
      terrainCache?.revision === c.terrainRevision &&
      terrainCache?.mapId === c.mapId
      ? terrainCache
      : null;
  }
  window.addEventListener("message", (e) => {
    if (
      e.source !== window ||
      e.origin !== location.origin ||
      e.data?.channel !== "__GBW_TERRAIN_V1__" ||
      e.data.type !== "terrain" ||
      !valid(frame)
    )
      return;
    const d = e.data.details;
    if (
      !d ||
      d.sceneId !== frame.terrainSceneId ||
      d.mapId !== frame.mapId ||
      d.terrainRevision !== frame.terrainRevision ||
      d.width * d.height > 16000000
    )
      return;
    const t = GBWSolver.decodeTerrain(d.bits, d.width, d.height);
    if (t) {
      terrainCache = {
        ...t,
        sceneId: d.sceneId,
        revision: d.terrainRevision,
        mapId: d.mapId,
      };
      cacheKey = "";
      result = null;
      console.info(
        "[GBW Nak] Máscara recebida; validação de alinhamento pendente",
        d.width,
        d.height,
      );
    }
  });
  function canvas() {
    return (
      document.querySelector("canvas.gb-battle-canvas") ||
      [...document.querySelectorAll("canvas")]
        .filter(
          (x) =>
            x.width >= 640 &&
            x.height >= 360 &&
            x.getBoundingClientRect().width > 100,
        )
        .sort((a, b) => b.width * b.height - a.width * a.height)[0]
    );
  }
  function valid(c) {
    const p = c?.scenePlayers || [];
    return (
      c?.sceneType === "live" &&
      p.length >= 1 &&
      true && // antiga: p.filter(...).length === 1
      true // antiga: p.every(...)
    );
  }
  function geometry(c) {
    return (
      [c.worldX, c.worldY, c.scale, c.stageWidth, c.stageHeight].every(
        finite,
      ) &&
      c.scale > 0 &&
      c.stageWidth > 0 &&
      c.stageHeight > 0
    );
  }
  function reset() {
    lockedSlot = null;
    target = null;
    result = null;
    cacheKey = "";
  }
  function init() {
    status = document.createElement("div");
    enabled = { checked: true };
    overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    overlay.style.cssText =
      "position:fixed;pointer-events:none;z-index:2147483646;overflow:hidden";
    document.body.append(overlay);
    createHud();
    loop();
  }
  window.addEventListener(
    "pointermove",
    (e) => {
      cursor = { clientX: e.clientX, clientY: e.clientY, target: e.target };
    },
    true,
  );
  window.addEventListener("blur", () => {
    cursor = null;
    ctrlCaptured = false;
  });
  // Marca o ponto da tela como alvo manual; substitui a trava de inimigo.
  function aimAt({ clientX, clientY, target: over }) {
    const c = frame,
      cv = canvas();
    if (
      !enabled?.checked ||
      panel?.contains(over) ||
      !valid(c) ||
      !geometry(c) ||
      !cv ||
      performance.now() - at > 1800
    )
      return false;
    const r = cv.getBoundingClientRect();
    if (
      !r.width ||
      !r.height ||
      clientX < r.left ||
      clientX > r.right ||
      clientY < r.top ||
      clientY > r.bottom
    )
      return false;
    autoOff();
    lockedSlot = null;
    target = {
      x: (((clientX - r.left) * c.stageWidth) / r.width - c.worldX) / c.scale,
      y: (((clientY - r.top) * c.stageHeight) / r.height - c.worldY) / c.scale,
    };
    cacheKey = "";
    result = null;
    return true;
  }
  // Toque: não há Ctrl/Esc. O botão "Marcar ponto" arma a marcação e o próximo
  // toque no jogo define o alvo, sem chegar ao jogo.
  const touchUi = matchMedia("(pointer: coarse)").matches;
  let marking = false,
    swallowing = false;
  if (touchUi)
    for (const type of [
      "pointerdown", "pointermove", "pointerup", "touchstart", "touchmove",
      "touchend", "mousedown", "mousemove", "mouseup", "click",
    ])
      window.addEventListener(
        type,
        (e) => {
          if (!e.isTrusted) return;
          if (type === "pointerdown") {
            swallowing = marking && !panel?.contains(e.target);
            if (swallowing && aimAt(e)) marking = false;
          }
          if (!swallowing) return;
          if (e.cancelable) e.preventDefault();
          e.stopImmediatePropagation();
        },
        { capture: true, passive: false },
      );
  let ctrlCaptured = false;
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.key === "Control" && ctrlCaptured) {
        e.preventDefault();
        e.stopImmediatePropagation();
        ctrlCaptured = false;
      }
    },
    true,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        autoOff();
        reset();
        return;
      }
      if (e.key !== "Control") return;
      if (ctrlCaptured) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (e.repeat || !cursor) return;
      if (!aimAt(cursor)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ctrlCaptured = true;
    },
    true,
  );
  let charge = null,
    altCaptured = false,
    solutionAt = 0,
    pending = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calibrationKey = "gbw-training-space-calibration-v1";
  let lead = 2,
    samples = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(calibrationKey) || "null");
    if (saved && finite(saved.lead)) {
      lead = clamp(saved.lead, 0, 20);
      samples = Number.isInteger(saved.samples) ? saved.samples : 0;
    }
  } catch {}
  window.addEventListener("message", (e) => {
    const m = e.data,
      r = pending;
    if (
      e.source !== window ||
      e.origin !== location.origin ||
      m?.channel !== "GBW_TRAINING_FIRE_V16" ||
      !r ||
      !valid(frame) ||
      !finite(m.power) ||
      m.power < 0 ||
      m.power > 100 ||
      m.at < r.released ||
      m.at - r.released > 1500 ||
      m.shot !== r.shot ||
      m.facing !== r.facing ||
      Math.abs(m.angle - r.angle) > 1.25
    )
      return;
    pending = null;
    const error = m.power - r.power;
    if (r.power > 5 && r.power < 95 && m.power > 0 && m.power < 100) {
      lead = clamp(lead + clamp(error, -8, 8) * 0.45, 0, 20);
      samples++;
      try {
        localStorage.setItem(calibrationKey, JSON.stringify({ lead, samples }));
      } catch {}
    }
    console.info("[GBW Calibration]", {
      desired: r.power,
      sent: m.power,
      error,
      lead,
      samples,
    });
  });
  window.addEventListener("message", (e) => {
    const m = e.data;
    if (
      e.source !== window ||
      e.origin !== location.origin ||
      m?.channel !== "GBW_TRAINING_FIRE_V16" ||
      !finite(m.power) ||
      !finite(m.angle)
    )
      return;
    // O pacote traz o ângulo bruto. Em terreno inclinado o jogo exibe outro
    // valor (angleDisplay), então usamos o exibido se for do mesmo disparo.
    const shown =
      valid(frame) &&
      performance.now() - at < 1800 &&
      finite(frame.angleDisplay) &&
      finite(frame.angleRaw) &&
      Math.abs(frame.angleRaw - m.angle) <= 1.25;
    lastFired = {
      power: m.power.toFixed(1),
      angle: shown
        ? `${frame.angleDisplay.toFixed(1)}°`
        : `${m.angle.toFixed(1)}° (nativo)`,
    };
  });
  // HUD compacto e translúcido, independente do estado da trajetória.
  function createHud() {
    const hud = document.createElement("div");
    hud.id = "mathmagic-hud";
    hud.style.cssText =
      "position:fixed;left:calc(10px + env(safe-area-inset-left,0px));" +
      "top:calc(10px + env(safe-area-inset-top,0px));z-index:2147483647;pointer-events:none;" +
      "padding:6px 9px;border:1px solid rgba(140,185,220,.25);border-radius:5px;" +
      "background:rgba(8,14,24,.45);color:#e6eef5;font:11px/1.5 Arial,sans-serif;" +
      "text-align:left;white-space:pre;text-shadow:0 1px 2px rgba(0,0,0,.9)";
    const title = document.createElement("div");
    title.textContent = "MathMagic Aim Pro";
    title.style.cssText = "font-weight:600;font-size:12px;color:#91cfff";
    hudInfo = document.createElement("div");
    lockButton = hudButton(() => {
      marking = false;
      nextEnemy();
    });
    hud.append(title, hudInfo, lockButton);
    if (touchUi) {
      markButton = hudButton(() => {
        marking = !marking;
      });
      clearButton = hudButton(() => {
        marking = false;
        autoOff();
        reset();
      });
      clearButton.textContent = "Limpar alvo";
      hud.append(markButton, clearButton);
    }
    document.body.append(hud);
    panel = hud;
  }
  function hudButton(onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.tabIndex = -1;
    b.style.cssText =
      "display:none;pointer-events:auto;cursor:pointer;margin-top:4px;" +
      `padding:${touchUi ? "8px 10px" : "2px 8px"};touch-action:manipulation;` +
      "border:1px solid rgba(145,207,255,.45);border-radius:4px;" +
      "background:rgba(145,207,255,.18);color:#e6eef5;font:11px/1.4 Arial,sans-serif";
    // O clique não pode chegar ao jogo nem dar foco ao botão: com foco, o
    // Espaço (tiro no modo Slice) acionaria o botão.
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"])
      b.addEventListener(type, (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.isTrusted) onClick();
    });
    return b;
  }
  function updateTouchButtons(fresh) {
    if (!touchUi) return;
    if (!fresh) marking = false;
    const label = marking ? "Toque no alvo…" : "Marcar ponto";
    if (markButton.textContent !== label) markButton.textContent = label;
    markButton.style.display =
      fresh && lockedSlot === null ? "block" : "none";
    clearButton.style.display = fresh && target ? "block" : "none";
  }
  function enemies() {
    if (!valid(frame) || !frame.botsOnly) return [];
    const self = frame.scenePlayers.find((p) => p.me);
    if (!self) return [];
    return frame.scenePlayers
      .filter((p) => !p.me && p.alive && (!self.team || p.team !== self.team))
      .sort((a, b) => a.slot - b.slot);
  }
  function nearestEnemy(list) {
    const self = frame.scenePlayers.find((p) => p.me);
    const far = (p) => Math.hypot(p.x - self.x, p.y - self.y);
    return list.reduce((a, b) => (far(b) < far(a) ? b : a));
  }
  // Esc, "Limpar alvo" e a mira manual desligam a detecção só nesta partida.
  function autoOff() {
    if (valid(frame)) autoOffScene = frame.terrainSceneId;
  }
  // Religa a detecção no mais próximo; se já travado, percorre a lista.
  function nextEnemy() {
    autoOffScene = null;
    const list = enemies();
    if (!list.length) return;
    const i = list.findIndex((p) => p.slot === lockedSlot);
    lockedSlot = (i < 0 ? nearestEnemy(list) : list[(i + 1) % list.length]).slot;
    followLock();
  }
  // Trava sozinho no inimigo mais próximo e mantém o alvo sobre ele; se for
  // eliminado, passa ao mais próximo que restar.
  function followLock() {
    if (
      lockedSlot === null &&
      (!valid(frame) || autoOffScene === frame.terrainSceneId)
    )
      return;
    const list = enemies();
    if (!list.length) {
      if (lockedSlot !== null) reset();
      return;
    }
    const enemy =
      list.find((p) => p.slot === lockedSlot) || nearestEnemy(list);
    lockedSlot = enemy.slot;
    if (target?.x !== enemy.x || target?.y !== enemy.y)
      target = { x: enemy.x, y: enemy.y };
  }
  function updateLockButton(fresh, list) {
    const locked = lockedSlot !== null;
    const label = !fresh
      ? ""
      : !frame.botsOnly
        ? "Travar inimigo: só contra bots"
        : !locked && list.length
          ? "Travar inimigo"
          : locked && list.length > 1
            ? "Trocar alvo"
            : "";
    const off = fresh && !frame.botsOnly;
    if (lockButton.textContent !== label) lockButton.textContent = label;
    lockButton.style.display = label ? "block" : "none";
    lockButton.style.opacity = off ? ".6" : "1";
    lockButton.style.pointerEvents = off ? "none" : "auto";
  }
  const MOBILE_NAMES = { jd: "JD", asate: "A.Sate", jfrog: "J.Frog" };
  function mobileName(value) {
    const id = String(value || "");
    if (!id) return "—";
    return (
      MOBILE_NAMES[id.toLowerCase()] || id.charAt(0).toUpperCase() + id.slice(1)
    );
  }
  function updateHud() {
    const fresh = valid(frame) && performance.now() - at < 1800;
    const self = fresh ? frame.scenePlayers.find((p) => p.me) : null;
    const list = fresh ? enemies() : [];
    const i = list.findIndex((p) => p.slot === lockedSlot);
    updateLockButton(fresh, list);
    updateTouchButtons(fresh);
    const text =
      `Mobile: ${mobileName(self?.mobile)}\n` +
      (i < 0
        ? ""
        : `Alvo: ${mobileName(list[i].mobile)} (${i + 1}/${list.length})\n`) +
      `Force: ${lastFired?.power ?? "—"} | Angle: ${lastFired?.angle ?? "—"}`;
    const full = target ? `${text}\nDrag auto: ${dragState()}` : text;
    if (hudInfo.textContent !== full) hudInfo.textContent = full;
  }
  let dragArmedAt = -Infinity;
  function dragState() {
    if (!frame?.botsOnly) return "só contra bots";
    return performance.now() - dragArmedAt < 200 ? "pronto" : "aguardando";
  }
  // Renovado a cada quadro com solução válida; drag-release.js expira sozinho.
  function armDrag(power) {
    if (!frame.botsOnly || !ownTurn() || charge) return;
    dragArmedAt = performance.now();
    window.postMessage({ channel: "__MMA_DRAG_V1__", power }, location.origin);
  }
  function ownTurn() {
    const c = frame;
    return (
      valid(c) &&
      performance.now() - at < 350 &&
      c.phase === "TURN" &&
      c.scenePlayers.filter((p) => p.active).length === 1 &&
      c.scenePlayers.some((p) => p.me && p.active)
    );
  }
  function space(type, cv) {
    cv.dispatchEvent(
      new KeyboardEvent(type, {
        key: " ",
        code: "Space",
        keyCode: 32,
        which: 32,
        bubbles: true,
        cancelable: true,
        composed: true,
      }),
    );
  }
  function finishCharge(reason, learn = false) {
    const run = charge;
    if (!run) return;
    charge = null;
    if (learn) pending = { ...run, released: performance.now() };
    else pending = null;
    space("keyup", run.cv);
    console.info("[GBW Training]", reason);
  }
  function tickCharge() {
    const r = charge;
    if (!r) return;
    const c = frame,
      t = performance.now();
    if (
      !ownTurn() ||
      document.hidden ||
      canvas() !== r.cv ||
      c.shot !== r.shot ||
      c.facing !== r.facing ||
      Math.abs(c.angleRaw - r.angle) > 1.25 ||
      target !== r.target
    ) {
      finishCharge("Carga interrompida; soltura pode disparar");
      return;
    }
    if (c.charging && finite(c.power) && c.power >= 0 && c.power <= 100) {
      r.seen = true;
      if (c.power >= Math.max(0.5, r.power - lead)) {
        finishCharge("Liberação antecipada: " + c.power, true);
        return;
      }
    } else if (r.seen) {
      finishCharge("Carga encerrada pelo jogo");
      return;
    }
    if ((!r.seen && t - r.start > 520) || t - r.start > 5000)
      finishCharge("Limite de segurança; verifique o disparo");
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.code !== "AltLeft" ||
        e.ctrlKey ||
        e.shiftKey ||
        e.metaKey ||
        !e.isTrusted
      )
        return;
      if (altCaptured) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (
        e.repeat ||
        charge ||
        !ownTurn() ||
        !target ||
        !result?.ok ||
        performance.now() - solutionAt > 250 ||
        !finite(result.power) ||
        result.power < 1 ||
        result.power > 100 ||
        frame.charging ||
        !frame.angleNativeValidated ||
        !finite(frame.angleRaw) ||
        document.hidden ||
        e.target?.closest?.("input,textarea,select,[contenteditable=true]")
      )
        return;
      const cv = document.querySelector("canvas.gb-battle-canvas");
      if (!cv) return;
      const c = frame,
        self = c.scenePlayers.find((p) => p.me);
      if (self.mobile === "nak" && c.shot === "shot2") return;
      const key = JSON.stringify({
        mobile: self.mobile,
        shot: c.shot || "shot1",
        self: { x: self.x, y: self.y },
        target,
        angle: c.angleRaw,
        tilt: c.bodyTilt,
        facing: c.facing,
        wind: { power: c.windPower, angleDeg: c.windAngleDeg },
        bounds: c.angleBounds,
        mapId: c.mapId,
        weatherZones: c.weatherZones,
        weatherRevision: c.weatherRevision,
        tornadoProjection: true,
      });
      if (key !== cacheKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      altCaptured = true;
      pending = null;
      charge = {
        cv,
        power: result.power,
        angle: c.angleRaw,
        shot: c.shot,
        facing: c.facing,
        target,
        start: performance.now(),
        seen: false,
      };
      space("keydown", cv);
    },
    true,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.code === "AltLeft" && altCaptured) {
        altCaptured = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  window.addEventListener("blur", () => {
    altCaptured = false;
    finishCharge("Janela perdeu foco; soltura pode disparar");
  });
  window.addEventListener("pagehide", () => finishCharge("Página fechada"));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) finishCharge("Aba oculta; soltura pode disparar");
  });
  function hideGuide() {
    if (guide) guide.style.display = "none";
  }
  function showGuide(power, color) {
    const gauge = [
      ...document.querySelectorAll(".powerrow .pgauge, .pgauge"),
    ].find((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width >= 70 &&
        r.height >= 4 &&
        getComputedStyle(el).visibility === "visible"
      );
    });
    if (!gauge || !finite(power) || power < 0 || power > 100) return false;
    const r = gauge.getBoundingClientRect();
    if (!guide) {
      guide = document.createElement("div");
      guide.setAttribute("aria-hidden", "true");
      guide.style.cssText =
        "position:fixed;pointer-events:none;z-index:2147483647;width:3px;transform:translateX(-50%);box-shadow:0 0 4px #000";
      const label = document.createElement("span");
      label.style.cssText =
        "position:absolute;bottom:calc(100% + 3px);left:50%;transform:translateX(-50%);background:#17202a;padding:2px 5px;border-radius:3px;font:bold 12px Arial;white-space:nowrap";
      guide.append(label);
      document.body.append(guide);
    }
    guide.style.display = "block";
    guide.style.left = r.left + (r.width * power) / 100 + "px";
    guide.style.top = r.top - 3 + "px";
    guide.style.height = r.height + 6 + "px";
    guide.style.background = color;
    guide.firstChild.style.color = color;
    guide.firstChild.textContent = power.toFixed(2);
    return true;
  }
  function node(tag, attrs) {
    const n = document.createElementNS(overlay.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    overlay.append(n);
    return n;
  }
  function loop() {
    requestAnimationFrame(loop);
    followLock();
    tickCharge();
    updateHud();
    hideGuide();
    const c = frame,
      cv = canvas();
    const clear = (s) => {
      overlay.replaceChildren();
      status.textContent = s;
    };
    if (!valid(c) || performance.now() - at > 1800 || !cv) {
      reset();
      match = null;
      return clear("Aguardando treino contra bots");
    }
    const id = c.mapId;
    if (match !== id || (c.phase === "PLACEMENT" && loop.phase !== "PLACEMENT"))
      reset();
    match = id;
    loop.phase = c.phase;
    if (!enabled.checked) return clear("Oculto");
    if (!geometry(c)) return clear("Câmera indisponível");
    if (!target) return clear("Posicione o cursor e pressione Ctrl");
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return clear("Canvas indisponível");
    overlay.style.left = r.left + "px";
    overlay.style.top = r.top + "px";
    overlay.style.width = r.width + "px";
    overlay.style.height = r.height + "px";
    overlay.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    overlay.replaceChildren();
    const project = (p) => [
      ((c.worldX + c.scale * p.x) * r.width) / c.stageWidth,
      ((c.worldY + c.scale * p.y) * r.height) / c.stageHeight,
    ];
    const [x, y] = project(target);
    node("circle", {
      cx: x,
      cy: y,
      r: 9,
      fill: "none",
      stroke: "#ffcf56",
      "stroke-width": 2,
    });
    node("path", {
      d: `M${x - 13} ${y}h26 M${x} ${y - 13}v26`,
      stroke: "#ffcf56",
      "stroke-width": 1.5,
    });
    const self = c.scenePlayers.find((p) => p.me);
    if (
      !c.angleNativeValidated ||
      ![
        self.x,
        self.y,
        c.angleRaw,
        c.bodyTilt,
        c.windPower,
        c.windAngleDeg,
      ].every(finite)
    ) {
      status.textContent = "Dados nativos incompletos";
      return;
    }
    const args = {
      mobile: self.mobile,
      shot: c.shot || "shot1",
      self: { x: self.x, y: self.y },
      target,
      angle: c.angleRaw,
      tilt: c.bodyTilt,
      facing: c.facing,
      wind: { power: c.windPower, angleDeg: c.windAngleDeg },
      bounds: c.angleBounds,
      mapId: c.mapId,
      weatherZones: c.weatherZones,
      weatherRevision: c.weatherRevision,
      tornadoProjection: true,
    };
    const isNak = self.mobile === "nak" && c.shot === "shot2";
    const terrain = nakTerrain(c);
    if (isNak && !terrain && performance.now() - lastTerrainRequest > 2000) {
      lastTerrainRequest = performance.now();
      window.postMessage(
        { channel: "__GBW_TERRAIN_V1__", type: "terrain_request" },
        location.origin,
      );
    }
    const key = JSON.stringify({
      ...args,
      ...(isNak
        ? {
            terrainRevision: terrain?.revision ?? null,
            terrainSceneId: c.terrainSceneId,
          }
        : {}),
    });
    if (terrain) {
      args.terrain = terrain;
      args.terrainVerified = false;
    }
    let stale = false;
    if (key !== cacheKey) {
      // Aparelho lento: o cálculo ocupa no máximo ~1/5 do tempo.
      if (performance.now() - lastSolve < Math.max(100, solveCost * 4)) {
        status.textContent = "Recalculando…";
        // Mantém a linha anterior na tela, sem liberar disparo com ela.
        if (!result?.ok) return;
        stale = true;
      } else {
        const start = performance.now();
        try {
          result = GBWSolver.solve(args);
        } catch (e) {
          result = { ok: false, reason: e.message };
        }
        cacheKey = key;
        lastSolve = performance.now();
        solveCost = lastSolve - start;
      }
    }
    if (!result?.ok) {
      status.textContent = result?.reason || "Calculando…";
      return;
    }
    if (!stale) {
      solutionAt = performance.now();
      armDrag(result.power);
    }
    const color = isNak
      ? "#ffb347"
      : result.warnings?.some((w) => /TORNADO|ESPELHO|Espelho/.test(w))
        ? "#ffb347"
        : result.hit
          ? "#39ff88"
          : "#ffb347";
    const dig = isNak ? result.nakDig : null;
    const entry = dig?.entry;
    const paths = entry
      ? [
          {
            points: result.path.filter((p) => p.t <= entry.t),
            underground: false,
          },
          {
            points: [entry, ...result.path.filter((p) => p.t > entry.t)],
            underground: true,
          },
        ]
      : (result.projectilePaths?.length
          ? result.projectilePaths.map((p) => p.path)
          : [result.path]
        ).map((points) => ({ points, underground: false }));
    for (const { points: path, underground } of paths) {
      if (!Array.isArray(path)) continue;
      node("polyline", {
        points: path
          .filter((p) => finite(p.x) && finite(p.y))
          .map((p) => project(p).join(","))
          .join(" "),
        fill: "none",
        stroke: underground ? "#ffd166" : color,
        "stroke-width": underground ? 1.25 : 1,
        "stroke-dasharray": underground ? "2 4" : "3 3",
      });
    }
    if (entry) {
      for (const [point, radius] of [
        [entry, 4],
        [dig.emerge, 6],
      ]) {
        if (!point) continue;
        const [cx, cy] = project(point);
        node("circle", {
          cx,
          cy,
          r: radius,
          fill: "none",
          stroke: "#ffd166",
          "stroke-width": 2,
        });
      }
    }
    status.textContent = `${self.mobile} | ${c.shot} | ângulo ${c.angleWorld}° | vento ${c.windPower} / ${c.windAngleDeg}°`;
    const power = document.createElement("div");
    power.style.cssText = "font-size:24px;font-weight:bold;color:" + color;
    power.textContent = "Força: " + result.power.toFixed(2);
    const gaugeFound = showGuide(result.power, color);
    status.append(
      power,
      document.createTextNode(
        isNak
          ? !terrain
            ? "Nak T2: aguardando máscara; somente voo aéreo"
            : dig?.emerge
              ? "Nak T2: entrada e saída estimadas (máscara provisória)"
              : "Nak T2: saída não localizada (máscara provisória)"
          : `${result.hit ? "Dentro do raio estimado" : "Ajuste o ângulo"} · distância mínima ${result.minDistance} · sem colisão de terreno${gaugeFound ? "" : " · barra nativa não localizada"}`,
      ),
    );
  }
  if (document.body) init();
  else document.addEventListener("DOMContentLoaded", init, { once: true });
})();
