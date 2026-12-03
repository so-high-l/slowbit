import { background, glow, type ScenePainter } from "./drawing.ts";

const TAU = Math.PI * 2;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const blend = (a: readonly number[], b: readonly number[], amount: number) =>
  `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * amount)).join(",")})`;

/** All motion follows session time, so pause/resume never jumps to wall time. */
export function undertowRoomState(t: number, focus = 0, reducedMotion = false) {
  const time = reducedMotion ? 0 : t;
  const progress = clamp((clamp(focus) - 0.015) / 0.97);
  const curtain = progress * progress * (3 - 2 * progress);
  return {
    time,
    curtain,
    curtainBottom: 129 + 566 * curtain,
    windowLight: 1 - curtain * 0.86,
    lampGlow: 0.095 + curtain * 0.075,
    lampBreath: 0.97 + Math.sin(time * TAU / 18) * 0.03,
    recordAngle: (time % 24) / 24 * TAU,
    plantSway: Math.sin(time * TAU / 15) * 0.012,
  };
}

function paintCurtains(ctx: CanvasRenderingContext2D, curtain: number, time: number) {
  if (curtain <= 0) return;
  const height = 566 * curtain;
  const bottom = 129 + height;
  for (const [x, width, right] of [[609, 392, 0], [1014, 440, 1]]) {
    const fabric = ctx.createLinearGradient(x, 129, x + width, bottom);
    fabric.addColorStop(0, right ? "#414047" : "#363b45");
    fabric.addColorStop(0.65, right ? "#474046" : "#3b3d45");
    fabric.addColorStop(1, right ? "#514345" : "#454047");
    ctx.fillStyle = fabric;ctx.fillRect(x, 129, width, height + 6);
    for (let fold = 0; fold < width; fold += 26) {
      const pleat = ctx.createLinearGradient(x + fold, 0, x + fold + 26, 0);
      pleat.addColorStop(0, "rgba(4,9,16,0.12)");
      pleat.addColorStop(0.45, "rgba(220,204,180,0.035)");
      pleat.addColorStop(1, "rgba(4,9,16,0.08)");
      ctx.fillStyle = pleat;ctx.fillRect(x + fold, 129, Math.min(26, width - fold), height + 6);
    }
    // Soft Roman folds keep the lowered fabric from becoming a flat rectangle.
    for (let y = 224; y < bottom - 12; y += 94) {
      ctx.fillStyle = "rgba(4,8,14,0.12)";ctx.fillRect(x, y, width, 5);
      ctx.fillStyle = "rgba(221,200,174,0.035)";ctx.fillRect(x, y + 5, width, 1);
    }
    const sway = Math.sin(time * TAU / 20 + right * 0.8) * 0.9 * curtain;
    ctx.fillStyle = "#605052";
    ctx.beginPath();ctx.moveTo(x, bottom - 5);
    ctx.bezierCurveTo(x + width * 0.3, bottom - 3 + sway, x + width * 0.7, bottom - 6 - sway, x + width, bottom - 4);
    ctx.lineTo(x + width, bottom + 4);ctx.lineTo(x, bottom + 4);ctx.closePath();ctx.fill();
    ctx.fillStyle = "rgba(8,9,15,0.2)";ctx.fillRect(x, bottom + 4, width, 4);
  }
  glow(ctx, 1201, 661, 255, `rgba(226,158,96,${curtain * 0.08})`);
  ctx.strokeStyle = "rgba(177,160,140,0.46)";ctx.lineWidth = 1;
  ctx.beginPath();ctx.moveTo(1441, 135);ctx.lineTo(1441, Math.min(694, bottom + 17));ctx.stroke();
  ctx.fillStyle = "#aa9271";ctx.beginPath();ctx.arc(1441, Math.min(693, bottom + 17), 2.7, 0, TAU);ctx.fill();
}

/** An original listening room, drawn entirely in Canvas. */
export const paintUndertow: ScenePainter = ({ ctx, w, h, t, focus = 0, reducedMotion = false }) => {
  if (w <= 0 || h <= 0) return;
  const room = undertowRoomState(t, focus, reducedMotion);
  const { time, curtain } = room;
  const scale = Math.max(w / 1600, h / 1000);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(w < h ? -1030 : -800, -500);
  background(ctx, 1600, 1000, blend([23, 32, 43], [19, 21, 28], curtain), blend([37, 35, 42], [35, 29, 34], curtain));

  // The large window is a view, not a luminous screen.
  ctx.fillStyle = "#090f18";
  ctx.fillRect(591, 112, 882, 605);
  const sky = ctx.createLinearGradient(0, 126, 0, 687);
  sky.addColorStop(0, "#14273c");
  sky.addColorStop(0.54, "#4b556b");
  sky.addColorStop(0.83, "#a27b7b");
  sky.addColorStop(1, "#c49b86");
  ctx.fillStyle = sky;
  ctx.fillRect(609, 129, 845, 566);
  ctx.save();
  ctx.beginPath(); ctx.rect(609, 129, 845, 566); ctx.clip();
  for (let i = 0; i < 12; i++) {
    const y = 210 + i * 31;
    const x = 730 + Math.sin(i * 4.1) * 160 + Math.sin(time * TAU / 80 + i * 0.5) * 18;
    ctx.fillStyle = i < 6 ? "rgba(29,42,61,0.19)" : "rgba(218,176,154,0.11)";
    ctx.beginPath();
    ctx.ellipse(x, y, 350 - i * 11, 4 + i * 0.9, -0.025, 0, TAU); ctx.fill();
  }
  // The far city is softened into the evening haze.
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ["#596071", "#414b60", "#27364a"][layer];
    for (let i = 0; i < 28; i++) {
      const x = 585 + i * 36 + layer * 13;
      const bh = 19 + (Math.sin(i * 17.31 + layer * 4) * 0.5 + 0.5) * (28 + layer * 22) + (i % 7 === 0 ? 22 : 0);
      const bottom = 603 + layer * 40;
      ctx.fillRect(x, bottom - bh, 19 + (Math.sin(i * 11.7) * 0.5 + 0.5) * 28, bh + 50);
      if (layer === 2) {
        for (let j = 0; j < 4; j++) {
          ctx.fillStyle = (i + j) % 4 === 0 ? "#c0a486" : "#6c7780";
          ctx.globalAlpha = 0.39 + Math.sin(time * TAU / 45 + i * 2 + j) * 0.025;
          ctx.fillRect(x + 6 + (j % 2) * 10, bottom - bh + 9 + Math.floor(j / 2) * 14, 3, 4);
        }
        ctx.globalAlpha = 1; ctx.fillStyle = "#27364a";
      }
    }
  }
  const passing = 600 + (time * 9 % 900);
  ctx.fillStyle = "rgba(238,190,137,0.55)"; ctx.fillRect(passing, 662, 8, 1.5);
  ctx.fillStyle = "rgba(238,190,137,0.13)"; ctx.fillRect(passing - 10, 662, 13, 1.5);
  const returning = 1510 - ((time * 6 + 330) % 960);
  ctx.fillStyle = "rgba(215,158,138,0.34)";ctx.fillRect(returning, 670, 5, 1.2);
  // Muted reflection from the room on the upper glass.
  const reflection = ctx.createLinearGradient(700, 200, 1400, 500);
  reflection.addColorStop(0, "rgba(224,185,130,0)");
  reflection.addColorStop(0.75, "rgba(224,185,130,0.045)");
  reflection.addColorStop(1, "rgba(224,185,130,0)");
  ctx.fillStyle = reflection; ctx.fillRect(609, 129, 845, 566);
  ctx.fillStyle = `rgba(5,11,20,${(1 - room.windowLight) * 0.2})`;ctx.fillRect(609, 129, 845, 566);
  // The fabric lowers in front of the horizontal window rail.
  ctx.fillStyle = "#151b24";ctx.fillRect(608, 478, 848, 11);
  ctx.fillStyle = "#363b42";ctx.fillRect(608, 478, 848, 2);
  paintCurtains(ctx, curtain, time);
  ctx.restore();
  ctx.fillStyle = "#151b24";
  ctx.fillRect(1001, 127, 13, 571);
  ctx.fillStyle = "#363b42";
  ctx.fillRect(1001, 127, 2, 571);
  ctx.fillStyle = "#0e141b"; ctx.fillRect(581, 705, 906, 20);
  ctx.fillStyle = "#3d3b3a"; ctx.fillRect(581, 705, 906, 3);

  // Architectural wall planes and a quiet slatted shelf.
  ctx.fillStyle = "#121b25";
  ctx.beginPath();ctx.moveTo(0, 0);ctx.lineTo(250, 0);ctx.lineTo(250, 755);ctx.lineTo(0, 880);ctx.closePath();ctx.fill();
  ctx.fillStyle = "#101820"; ctx.fillRect(310, 400, 197, 222);
  ctx.fillStyle = "#65584b"; ctx.fillRect(300, 616, 227, 8);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = ["#645e57", "#4f5c5f", "#8c7d6b", "#555260"][i % 4];
    ctx.fillRect(327 + i * 17, 545 + i % 3 * 8, 11, 70 - i % 3 * 8);
  }
  glow(ctx, 1107, 706, 335, `rgba(227,158,89,${(0.12 + curtain * 0.1) * room.lampBreath})`);
  const floor = ctx.createLinearGradient(0, 800, 0, 1000);
  floor.addColorStop(0, blend([41,39,42], [39,30,31], curtain));floor.addColorStop(1, blend([17,25,30], [17,20,25], curtain));
  ctx.fillStyle = floor;ctx.fillRect(0, 800, 1600, 200);

  // Solid walnut desk, with its small objects kept below the view.
  const desk = ctx.createLinearGradient(0, 752, 0, 905);
  desk.addColorStop(0, blend([88,71,60], [79,59,47], curtain));desk.addColorStop(0.5, blend([113,85,66], [113,77,51], curtain));desk.addColorStop(1, blend([51,45,41], [45,35,32], curtain));
  ctx.fillStyle = desk;
  ctx.beginPath();ctx.moveTo(279, 752);ctx.lineTo(1453, 752);ctx.lineTo(1595, 884);ctx.lineTo(150, 884);ctx.closePath();ctx.fill();
  ctx.fillStyle = "#292628";ctx.fillRect(150, 883, 1445, 22);
  ctx.fillStyle = "#121a21";ctx.fillRect(254, 905, 18, 95);ctx.fillRect(1440, 905, 18, 95);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = `rgba(194,145,102,${0.016 + i % 3 * 0.006})`;
    ctx.beginPath();ctx.moveTo(290 - i * 5, 758 + i * 5);ctx.lineTo(1460 + i * 5, 758 + i * 5);ctx.stroke();
  }
  glow(ctx, 1120, 785, 190, `rgba(232,164,97,${(0.12 + curtain * 0.12) * room.lampBreath})`);

  // A low turntable and a record sleeve.
  ctx.fillStyle = "#252b30";ctx.fillRect(469, 765, 260, 66);
  ctx.fillStyle = "#414144";ctx.fillRect(469, 765, 260, 3);
  ctx.fillStyle = "#11171d";ctx.beginPath();ctx.ellipse(580, 790, 72, 22, 0, 0, TAU);ctx.fill();
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = "rgba(145,151,148,0.08)";
    ctx.beginPath();ctx.ellipse(580, 790, 35 + i * 4, 10 + i * 1.2, 0, 0, TAU);ctx.stroke();
  }
  ctx.fillStyle = "#a28d70";ctx.beginPath();ctx.ellipse(580, 790, 13, 4, 0, 0, TAU);ctx.fill();
  ctx.save();ctx.translate(580, 790);ctx.scale(1, 0.31);ctx.rotate(room.recordAngle);
  ctx.fillStyle = "#d0bd95";ctx.beginPath();ctx.arc(7, -4, 2.4, 0, TAU);ctx.fill();
  ctx.strokeStyle = "rgba(197,208,201,0.12)";ctx.lineWidth = 1;
  ctx.beginPath();ctx.arc(0, 0, 58, 0.1, 0.75);ctx.stroke();ctx.restore();
  ctx.strokeStyle = "#a0a29e";ctx.lineWidth = 3;
  ctx.beginPath();ctx.moveTo(696, 778);ctx.lineTo(670, 796);ctx.lineTo(632, 799);ctx.stroke();
  ctx.fillStyle = "#364345";ctx.fillRect(789, 772, 144, 24);
  ctx.fillStyle = "#bfaa87";ctx.fillRect(797, 796, 136, 3);
  ctx.fillStyle = "#293136";ctx.fillRect(780, 802, 159, 15);

  // Ceramic cup.
  ctx.strokeStyle = "#aca18b";ctx.lineWidth = 4;
  ctx.beginPath();ctx.ellipse(1016, 790, 12, 11, 0, 0, TAU);ctx.stroke();
  ctx.fillStyle = "#a19c8c";ctx.fillRect(975, 770, 35, 33);
  ctx.beginPath();ctx.ellipse(992.5, 803, 17.5, 5, 0, 0, TAU);ctx.fill();
  ctx.fillStyle = "#c2b7a0";ctx.beginPath();ctx.ellipse(992.5, 770, 17.5, 5, 0, 0, TAU);ctx.fill();
  ctx.fillStyle = "#363030";ctx.beginPath();ctx.ellipse(992.5, 770, 13, 3.3, 0, 0, TAU);ctx.fill();
  // Three fading curls form a seamless steam loop above the cup.
  for (let i = 0; i < 3; i++) {
    const phase = (time / 9 + i / 3) % 1;
    const drift = Math.sin(phase * TAU + i * 1.7) * 4;
    const y = 764 - phase * 30;
    ctx.strokeStyle = `rgba(226,219,200,${Math.sin(phase * Math.PI) * (0.085 + curtain * 0.025)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();ctx.moveTo(990 + i * 3, y);
    ctx.bezierCurveTo(981 + drift, y - 13, 1004 + drift, y - 24, 991 + drift, y - 37);ctx.stroke();
  }

  // Mushroom lamp: a warm pool of light, not a flashing music visualizer.
  glow(ctx, 1173, 662, 180, `rgba(244,176,105,${room.lampGlow * room.lampBreath})`);
  ctx.fillStyle = "#9c7653";ctx.fillRect(1164, 658, 18, 119);
  ctx.fillStyle = "#b0926d";ctx.beginPath();ctx.ellipse(1173, 778, 47, 9, 0, 0, TAU);ctx.fill();
  const shade = ctx.createLinearGradient(0, 590, 0, 668);
  shade.addColorStop(0, blend([203,173,133], [218,175,119], curtain));shade.addColorStop(0.8, blend([217,189,148], [234,193,135], curtain));shade.addColorStop(1, blend([241,209,161], [249,215,154], curtain));
  ctx.fillStyle = shade;ctx.beginPath();ctx.moveTo(1077, 657);ctx.bezierCurveTo(1081, 570, 1265, 570, 1269, 657);ctx.closePath();ctx.fill();
  ctx.fillStyle = "#edcc9a";ctx.beginPath();ctx.ellipse(1173, 657, 96, 9, 0, 0, TAU);ctx.fill();
  for (let i = 0; i < 7; i++) {
    const drift = (time / 32 + i * 0.137) % 1;
    const x = 1095 + Math.sin(i * 2.7 + drift * 3) * 63;
    ctx.fillStyle = `rgba(231,201,157,${Math.sin(drift * Math.PI) * 0.09})`;
    ctx.beginPath();ctx.arc(x, 798 - drift * 135, 0.7, 0, TAU);ctx.fill();
  }

  // Rubber plant, with broad leaves catching the window light.
  ctx.strokeStyle = "#303c37";ctx.lineWidth = 5;
  ctx.beginPath();ctx.moveTo(1372, 779);ctx.bezierCurveTo(1378, 704, 1392 + room.plantSway * 80, 629, 1366 + room.plantSway * 180, 569);ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const y = 575 + i * 21; const right = i % 2 === 0; const x = 1371 + Math.sin(i * 0.8) * 9;
    ctx.save();ctx.translate(x + room.plantSway * (780 - y) * 0.45, y);ctx.rotate((right ? -0.6 : -2.6) + room.plantSway * (1 - i * 0.065));
    ctx.fillStyle = right ? blend([53,78,72], [49,65,53], curtain) : blend([36,60,58], [33,50,43], curtain);
    ctx.beginPath();ctx.moveTo(0, 0);ctx.bezierCurveTo(20, -23, 62, -22, 72, 0);ctx.bezierCurveTo(45, 16, 15, 14, 0, 0);ctx.fill();ctx.restore();
  }
  ctx.fillStyle = "#5e5b51";
  ctx.beginPath();ctx.moveTo(1332, 748);ctx.lineTo(1418, 748);ctx.lineTo(1404, 802);ctx.lineTo(1344, 802);ctx.closePath();ctx.fill();
  ctx.fillStyle = "#767367";ctx.beginPath();ctx.ellipse(1375, 748, 43, 8, 0, 0, TAU);ctx.fill();
  ctx.fillStyle = "#192529";
  ctx.beginPath();ctx.roundRect(746, 912, 290, 180, 75);ctx.fill();
  ctx.restore();
};
