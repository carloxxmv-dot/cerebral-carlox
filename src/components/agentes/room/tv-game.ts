export const GAME_W = 62;
export const GAME_H = 36;
export const GAME_LOOP = 20;

type C = CanvasRenderingContext2D;

function h(n: number) { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); }
const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
const ease = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

const FACADES = ["#B87A5A", "#6E7E9A", "#D8B878", "#8A6A9A", "#7A9A7A", "#C86A5A", "#5E8EA8", "#E0D2B4"];

interface Cam { pos: number; height: number; yaw: number; bob: number }

function scene(c: C, cam: Cam, t: number, police: number) {
  const hz = Math.round(14 - cam.height + cam.bob);
  const cx = Math.round(GAME_W / 2 + cam.yaw);
  for (let y = 0; y < hz; y++) {
    const k = y / Math.max(1, hz);
    c.fillStyle = k < 0.35 ? "#5FA8E8" : k < 0.7 ? "#86C0F0" : "#B8DAF6";
    c.fillRect(0, y, GAME_W, 1);
  }
  c.fillStyle = "#FFF4C8"; c.fillRect(cx + 16, 3, 4, 4); c.fillStyle = "#FFFFFF"; c.fillRect(cx + 17, 4, 2, 2);
  c.fillStyle = "#9AA6B8"; for (let i = -40; i < 100; i += 7) c.fillRect(cx + i - 30, hz - 3 - Math.floor(h(i) * 5), 5, 3 + Math.floor(h(i) * 5));
  for (let y = hz; y < GAME_H; y++) {
    const dy = y - hz + 1;
    const z = 60 / dy;
    const half = 1 + dy * 1.6;
    const side = half + 1 + dy * 0.5;
    const stripe = Math.floor((z + cam.pos) / 2.2) % 2 === 0;
    c.fillStyle = stripe ? "#7A7A80" : "#86868C"; c.fillRect(0, y, GAME_W, 1);
    c.fillStyle = stripe ? "#4A4A52" : "#52525A"; c.fillRect(Math.round(cx - half), y, Math.round(half * 2), 1);
    c.fillStyle = stripe ? "#C8C8CC" : "#B0B0B6"; c.fillRect(Math.round(cx - side), y, Math.round(side - half), 1); c.fillRect(Math.round(cx + half), y, Math.round(side - half), 1);
    if (Math.floor((z + cam.pos) / 1.4) % 2 === 0) { c.fillStyle = "#F4E27A"; c.fillRect(cx, y, Math.max(1, Math.round(dy / 10)), 1); }
  }
  const items: { z: number; draw: () => void }[] = [];
  const base = Math.floor(cam.pos / 6);
  for (let i = base; i < base + 14; i++) {
    const wz = i * 6 + 3 - cam.pos;
    if (wz < 1.2 || wz > 60) continue;
    for (const s of [-1, 1]) {
      const k = h(i * 3 + (s > 0 ? 7 : 0));
      items.push({
        z: wz,
        draw: () => {
          const sc = 60 / wz;
          const y0 = hz + sc - 1;
          const half = 1 + sc * 1.6 + 1 + sc * 0.5;
          const x0 = s < 0 ? cx - half - sc * 5 : cx + half;
          const bw = Math.max(1, Math.round(sc * 5)), bh = Math.max(2, Math.round(sc * (4 + k * 6)));
          c.fillStyle = FACADES[Math.floor(k * FACADES.length)];
          c.fillRect(Math.round(x0), Math.round(y0 - bh), bw, bh);
          c.fillStyle = "rgba(20,30,50,0.55)";
          if (sc > 1.4) for (let yy = Math.round(y0 - bh) + 1; yy < y0 - 1; yy += Math.max(2, Math.round(sc))) for (let xx = Math.round(x0) + 1; xx < x0 + bw - 1; xx += Math.max(2, Math.round(sc))) c.fillRect(xx, yy, Math.max(1, Math.round(sc * 0.5)), Math.max(1, Math.round(sc * 0.5)));
          c.fillStyle = "rgba(0,0,0,0.18)"; c.fillRect(Math.round(s < 0 ? x0 + bw - Math.max(1, sc * 0.6) : x0), Math.round(y0 - bh), Math.max(1, Math.round(sc * 0.6)), bh);
        },
      });
    }
  }
  for (let i = 0; i < 3; i++) {
    const wz = ((i * 23 + 11 - cam.pos * 0.55) % 66 + 66) % 66;
    if (wz < 3 || wz > 60) continue;
    items.push({
      z: wz,
      draw: () => {
        const sc = 60 / wz;
        const y0 = hz + sc - 1, lane = (i % 2 ? -0.5 : 0.5) * sc * 1.2;
        const w = Math.max(2, Math.round(sc * 1.6)), hh = Math.max(1, Math.round(sc * 0.9));
        c.fillStyle = ["#C8102E", "#F4F4F6", "#2F6BFF"][i]; c.fillRect(Math.round(cx + lane - w / 2), Math.round(y0 - hh), w, hh);
        c.fillStyle = "#1A1A1E"; c.fillRect(Math.round(cx + lane - w / 2), Math.round(y0 - 1), w, 1);
        c.fillStyle = "#FF3030"; c.fillRect(Math.round(cx + lane - w / 2), Math.round(y0 - hh / 2), 1, 1); c.fillRect(Math.round(cx + lane + w / 2 - 1), Math.round(y0 - hh / 2), 1, 1);
      },
    });
  }
  items.sort((a, b) => b.z - a.z).forEach((it) => it.draw());
  if (police > 0) {
    c.globalAlpha = 0.18 * police;
    c.fillStyle = Math.floor(t * 6) % 2 ? "#FF2A2A" : "#2F6BFF";
    c.fillRect(0, 0, GAME_W, GAME_H);
    c.globalAlpha = 1;
  }
  return { hz, cx };
}

function ped(c: C, x: number, y: number, sc: number, dead: boolean) {
  const w = Math.max(2, Math.round(sc * 0.8)), hh = Math.max(3, Math.round(sc * 2.2));
  if (dead) {
    c.fillStyle = "#8A0E1A"; c.fillRect(Math.round(x - hh / 2 - 1), Math.round(y - 1), hh + 3, 2);
    c.fillStyle = "#2F6BFF"; c.fillRect(Math.round(x - hh / 2), Math.round(y - w), hh, w);
    c.fillStyle = "#F2C6A0"; c.fillRect(Math.round(x + hh / 2 - w / 2), Math.round(y - w), Math.max(1, Math.round(w * 0.8)), w);
    return;
  }
  c.fillStyle = "#2F6BFF"; c.fillRect(Math.round(x - w / 2), Math.round(y - hh), w, Math.round(hh * 0.6));
  c.fillStyle = "#2C3440"; c.fillRect(Math.round(x - w / 2), Math.round(y - hh * 0.4), w, Math.round(hh * 0.4));
  c.fillStyle = "#F2C6A0"; c.fillRect(Math.round(x - w / 2), Math.round(y - hh - w * 0.9), w, Math.max(1, Math.round(w * 0.9)));
}

function handlebars(c: C, lift: number, t: number, speed: number) {
  const y = GAME_H - 8 + lift;
  if (y >= GAME_H) return;
  const shake = speed > 0.2 ? Math.round(Math.sin(t * 30) * 0.6) : 0;
  c.fillStyle = "#141416";
  c.fillRect(6, y + 3 + shake, 50, 3);
  c.fillRect(4, y + 1 + shake, 6, 5); c.fillRect(52, y + 1 + shake, 6, 5);
  c.fillStyle = "#2FC23E"; c.fillRect(20, y + 2 + shake, 22, 7);
  c.fillStyle = "#1E8A2A"; c.fillRect(20, y + 7 + shake, 22, 2);
  c.fillStyle = "#0E0E12"; c.fillRect(25, y + 3 + shake, 12, 4);
  c.fillStyle = "#68E8FA"; c.fillRect(26, y + 4 + shake, Math.max(1, Math.round(10 * speed)), 1);
  c.fillStyle = "#FF6A1A"; c.fillRect(26, y + 5 + shake, 2, 1);
  c.fillStyle = "#C8C8CC"; c.fillRect(1, y - 2 + shake, 4, 3); c.fillRect(57, y - 2 + shake, 4, 3);
  c.fillStyle = "#3A4A5C"; c.fillRect(2, y - 1 + shake, 2, 1); c.fillRect(58, y - 1 + shake, 2, 1);
  c.fillStyle = "#E0A27A"; c.fillRect(5, y + 2 + shake, 3, 3); c.fillRect(54, y + 2 + shake, 3, 3);
}

function gun(c: C, lift: number, flash: boolean) {
  const x = 40, y = GAME_H - 12 + lift;
  if (y >= GAME_H) return;
  c.fillStyle = "#E0A27A"; c.fillRect(x + 4, y + 6, 6, 7);
  c.fillStyle = "#1A1A1E"; c.fillRect(x, y + 2, 12, 4); c.fillRect(x + 6, y + 5, 3, 5);
  c.fillStyle = "#4A4A52"; c.fillRect(x, y + 2, 12, 1);
  if (flash) { c.fillStyle = "#FFE135"; c.fillRect(x - 4, y + 1, 4, 5); c.fillStyle = "#FFFFFF"; c.fillRect(x - 3, y + 2, 2, 3); }
}

export function drawGame(c: C, tAbs: number) {
  const t = ((tAbs % GAME_LOOP) + GAME_LOOP) % GAME_LOOP;
  let pos: number, height = 0, bars = 0, gunLift = 12, yaw = 0, speed = 1, police = 0, dead = false, flash = false;
  if (t < 8) { pos = t * 9; speed = 1; }
  else if (t < 9.5) { const k = (t - 8) / 1.5; pos = 72 + 9 * 1.5 * (k - (k * k) / 2); speed = 1 - k; }
  else if (t < 10.5) { pos = 78.75; speed = 0; bars = ease(t - 9.5) * 14; height = -ease(t - 9.5) * 2; }
  else if (t < 13) { pos = 78.75 + (t - 10.5) * 1.6; speed = 0; bars = 14; height = -2; }
  else if (t < 14.5) { pos = 82.75; speed = 0; bars = 14; height = -2; gunLift = lerp(12, 0, (t - 13) * 3); flash = t > 13.7 && t < 13.9; dead = t > 13.8; }
  else if (t < 16) { pos = 82.75; speed = 0; bars = 14; height = -2; gunLift = lerp(0, 12, (t - 14.5) * 2); yaw = Math.sin(ease((t - 14.5) / 1.5) * Math.PI) * 26; dead = true; }
  else if (t < 17) { pos = 82.75; speed = 0; bars = 14 - ease(t - 16) * 14; height = -2 + ease(t - 16) * 2; dead = true; }
  else { const k = t - 17; pos = 82.75 + k * k * 4 + k * 4; speed = Math.min(1, k / 2); police = Math.min(1, k); dead = true; }
  const bob = speed > 0.2 ? Math.round(Math.sin(t * 14) * 0.6) : t > 10.5 && t < 13 ? Math.round(Math.sin(t * 9)) : 0;
  const { hz, cx } = scene(c, { pos, height, yaw, bob }, t, police);
  const pedZ = 86 - pos;
  if (pedZ > 1.5 && pedZ < 40 && t > 9) {
    const sc = 60 / pedZ;
    const half = 1 + sc * 1.6;
    ped(c, cx + half + sc * 0.8, hz + sc - 1, sc, dead);
  }
  if (t >= 13 && t < 14.5) { c.fillStyle = "#FFFFFF"; c.fillRect(cx + 9, hz + 6, 1, 3); c.fillRect(cx + 8, hz + 7, 3, 1); }
  handlebars(c, bars, t, speed);
  gun(c, gunLift, flash);
  c.fillStyle = "rgba(0,0,0,0.45)"; c.fillRect(GAME_W - 17, 1, 16, 5);
  const stars = t < 13.8 ? 0 : t < 17 ? 1 : 2;
  for (let i = 0; i < 5; i++) { c.fillStyle = i < stars ? "#FFE135" : "#5A5A60"; c.fillRect(GAME_W - 16 + i * 3, 2, 2, 2); c.fillRect(GAME_W - 15 + i * 3, 4, 1, 1); }
  c.fillStyle = "#3EDB5A"; c.fillRect(2, 2, 1, 3);
  const money = t > 13.8 ? 4 : 3;
  for (let i = 0; i < money; i++) c.fillRect(4 + i * 2, 2 + (i % 2), 1, 2);
  c.fillStyle = "rgba(0,0,0,0.55)"; c.fillRect(1, GAME_H - 10, 9, 9);
  c.fillStyle = "#5E6E86"; c.fillRect(2, GAME_H - 9, 7, 7);
  c.fillStyle = "#86868C"; c.fillRect(5, GAME_H - 9, 1, 7);
  c.fillStyle = "#FFFFFF"; c.fillRect(5, GAME_H - 6, 1, 1);
  if (police > 0 && Math.floor(t * 6) % 2) { c.fillStyle = "#FF2A2A"; c.fillRect(5, GAME_H - 3, 1, 1); }
}
