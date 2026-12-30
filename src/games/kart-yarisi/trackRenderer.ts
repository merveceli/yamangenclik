import type { LaneIndex } from "./logic";

export interface RivalKartEntity {
  id: number;
  lane: LaneIndex;
  targetLane: LaneIndex;
  x: number; // interpolated normalized lane offset
  /** Depth along road: 0.04 = far horizon, 1.0 = beside player, >1.05 = behind camera */
  z: number;
  speedOffset: number;
  bodyColor: string;
  trimColor: string;
  helmetColor: string;
  wobblePhase: number;
  passedPlayer: boolean;
  bumpTimer: number;
}

export interface RaceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "flame" | "smoke" | "spark" | "confetti";
}

export interface FloatingPopup {
  x: number; // normalized offset relative to screen width (0.5 = center)
  y: number; // normalized offset relative to screen height
  text: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface TrackCloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

export interface RenderTrackState {
  roadScroll: number;
  speed: number;
  curve: number; // -1..1
  playerX: number; // -0.62, 0, 0.62
  playerTilt: number; // radians
  wheelPhase: number;
  scarfPhase: number;
  shakeAmount: number;
  brakeGlow: number; // 0..1
  turboActive: boolean;
  turboFlash: number; // 0..1
  selectedLane: LaneIndex;
  gateZ: number; // 0..1.08
  gateVisible: boolean;
  gateFeedback: {
    selectedLane: LaneIndex;
    correctLane: LaneIndex;
    isCorrect: boolean;
  } | null;
  archZ: number | null; // 0..1.1 for checkered lap/finish gantry
  archLabel: string | null;
  archCheckered: boolean;
  rivals: RivalKartEntity[];
  particles: RaceParticle[];
  popups: FloatingPopup[];
  clouds: TrackCloud[];
  hitFlash: number; // 0..1 subtle red/green vignette pulse
  hitFlashColor: string;
  timeSec: number;
}

const LANE_CENTERS = [-0.62, 0, 0.62] as const;

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function projectPoint(
  zNorm: number,
  xNorm: number,
  width: number,
  height: number,
  horizonY: number,
  curve: number
) {
  const clamped = Math.max(0.01, Math.min(1.25, zNorm));
  // Nonlinear perspective curve gives crisp depth near player and smooth distance
  const persp = Math.pow(clamped, 1.85);
  const y = horizonY + persp * (height - horizonY);
  const roadHalfW = width * (0.06 + persp * 0.50);
  // Subtle S-curve bend stronger in the distance, anchored under the player kart
  const bend = curve * (1 - persp) * (1 - persp) * width * 0.14;
  const cx = width * 0.5 + bend;
  return {
    x: cx + xNorm * roadHalfW,
    y,
    cx,
    roadHalfW,
    scale: Math.max(0.14, 0.16 + persp * 0.92),
  };
}

export function renderKartTrack(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RenderTrackState
): void {
  if (width <= 0 || height <= 0) return;

  const horizonY = height * 0.34;
  const shakeX =
    state.shakeAmount > 0.01 ? (Math.random() * 2 - 1) * state.shakeAmount : 0;
  const shakeY =
    state.shakeAmount > 0.01 ? (Math.random() * 2 - 1) * state.shakeAmount * 0.7 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Subtle turbo zoom punch
  if (state.turboActive) {
    const zoom = 1.028 + Math.sin(state.timeSec * 16) * 0.005;
    ctx.translate(width * 0.5, height * 0.6);
    ctx.scale(zoom, zoom);
    ctx.translate(-width * 0.5, -height * 0.6);
  }

  // 1. Bright sunny daytime sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
  skyGrad.addColorStop(0, "#4AA8EE");
  skyGrad.addColorStop(0.55, "#94D4FF");
  skyGrad.addColorStop(1, "#FFF2D6");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-20, -20, width + 40, horizonY + 36);

  // Warm sun glow on right sky
  const sunX = width * 0.8 - state.curve * width * 0.04;
  const sunY = horizonY * 0.42;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, Math.min(width, height) * 0.24);
  sunGlow.addColorStop(0, "rgba(255, 250, 204, 0.95)");
  sunGlow.addColorStop(0.35, "rgba(255, 226, 138, 0.45)");
  sunGlow.addColorStop(1, "rgba(255, 226, 138, 0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(width, height) * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFF7CC";
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.max(16, width * 0.03), 0, Math.PI * 2);
  ctx.fill();

  // Parallax fluffy clouds
  for (const c of state.clouds) {
    const cx = (((c.x - state.curve * 0.03) % 1.2) + 1.2) % 1.2 - 0.1;
    drawCloud(ctx, cx * width, c.y * height + 8, c.scale * (Math.min(width, 900) / 760));
  }

  // 2. Distant rolling mountains & green hills (parallax shifted by curve)
  const hillShift = -state.curve * width * 0.09;
  drawMountainRange(ctx, width, horizonY, hillShift * 0.45, "#8AB7D8", "#9EC8E4", 0.95);
  drawRollingHills(ctx, width, horizonY, hillShift, "#63AD61", "#4B974A");

  // 3. Perspective-sliced grass, rumble curbs & asphalt road
  const slices = 56;
  const roadBottom = height + 16;
  const stripeRate = 6.2;

  for (let i = 0; i < slices; i += 1) {
    const t0 = i / slices;
    const t1 = (i + 1) / slices;
    const p0 = projectPoint(t0, 0, width, roadBottom, horizonY, state.curve);
    const p1 = projectPoint(t1, 0, width, roadBottom, horizonY, state.curve);

    const depthCoord = 1 / Math.max(0.08, t0 + 0.14);
    const stripeIndex = Math.floor((depthCoord + state.roadScroll) * stripeRate);
    const isAlt = ((stripeIndex % 2) + 2) % 2 === 0;

    // Alternating mowed meadow grass
    ctx.fillStyle = isAlt ? "#5DB64F" : "#4CA642";
    ctx.fillRect(-24, p0.y, width + 48, Math.ceil(p1.y - p0.y) + 1.5);

    // Subtle sandy shoulder border outside curbs
    const sh0 = p0.roadHalfW * 1.15;
    const sh1 = p1.roadHalfW * 1.15;
    ctx.fillStyle = isAlt ? "#DFC89F" : "#D4BA8B";
    ctx.beginPath();
    ctx.moveTo(p0.cx - sh0, p0.y);
    ctx.lineTo(p0.cx + sh0, p0.y);
    ctx.lineTo(p1.cx + sh1, p1.y + 1);
    ctx.lineTo(p1.cx - sh1, p1.y + 1);
    ctx.closePath();
    ctx.fill();

    // Red & white alternating rumble curbs
    const curb0 = p0.roadHalfW * 1.075;
    const curb1 = p1.roadHalfW * 1.075;
    ctx.fillStyle = isAlt ? "#EA4C3A" : "#FFF8EA";
    ctx.beginPath();
    ctx.moveTo(p0.cx - curb0, p0.y);
    ctx.lineTo(p0.cx + curb0, p0.y);
    ctx.lineTo(p1.cx + curb1, p1.y + 1);
    ctx.lineTo(p1.cx - curb1, p1.y + 1);
    ctx.closePath();
    ctx.fill();

    // Asphalt surface with slight alternating luminance for high-speed feel
    ctx.fillStyle = isAlt ? "#363D49" : "#2E3540";
    ctx.beginPath();
    ctx.moveTo(p0.cx - p0.roadHalfW, p0.y);
    ctx.lineTo(p0.cx + p0.roadHalfW, p0.y);
    ctx.lineTo(p1.cx + p1.roadHalfW, p1.y + 1);
    ctx.lineTo(p1.cx - p1.roadHalfW, p1.y + 1);
    ctx.closePath();
    ctx.fill();

    // Selected lane subtle spotlight glow along the asphalt
    if (!state.gateFeedback || state.gateFeedback.isCorrect) {
      const selCenter = LANE_CENTERS[state.selectedLane];
      const laneW = 0.285;
      const sx0L = p0.cx + (selCenter - laneW) * p0.roadHalfW;
      const sx0R = p0.cx + (selCenter + laneW) * p0.roadHalfW;
      const sx1L = p1.cx + (selCenter - laneW) * p1.roadHalfW;
      const sx1R = p1.cx + (selCenter + laneW) * p1.roadHalfW;
      ctx.fillStyle = state.turboActive
        ? "rgba(56, 189, 248, 0.14)"
        : "rgba(255, 198, 92, 0.09)";
      ctx.beginPath();
      ctx.moveTo(sx0L, p0.y);
      ctx.lineTo(sx0R, p0.y);
      ctx.lineTo(sx1R, p1.y + 1);
      ctx.lineTo(sx1L, p1.y + 1);
      ctx.closePath();
      ctx.fill();
    }

    // Solid white road outer edge lines
    const edgeW0 = Math.max(1.2, p0.roadHalfW * 0.025);
    const edgeW1 = Math.max(1.5, p1.roadHalfW * 0.025);
    ctx.fillStyle = "rgba(255, 252, 244, 0.85)";
    // Left edge line
    ctx.beginPath();
    ctx.moveTo(p0.cx - p0.roadHalfW + edgeW0, p0.y);
    ctx.lineTo(p0.cx - p0.roadHalfW + edgeW0 * 2.1, p0.y);
    ctx.lineTo(p1.cx - p1.roadHalfW + edgeW1 * 2.1, p1.y + 1);
    ctx.lineTo(p1.cx - p1.roadHalfW + edgeW1, p1.y + 1);
    ctx.closePath();
    ctx.fill();
    // Right edge line
    ctx.beginPath();
    ctx.moveTo(p0.cx + p0.roadHalfW - edgeW0 * 2.1, p0.y);
    ctx.lineTo(p0.cx + p0.roadHalfW - edgeW0, p0.y);
    ctx.lineTo(p1.cx + p1.roadHalfW - edgeW1, p1.y + 1);
    ctx.lineTo(p1.cx + p1.roadHalfW - edgeW1 * 2.1, p1.y + 1);
    ctx.closePath();
    ctx.fill();

    // Dashed 3-lane dividers
    if (isAlt) {
      const divW0 = Math.max(1.4, p0.roadHalfW * 0.026);
      const divW1 = Math.max(2, p1.roadHalfW * 0.026);
      ctx.fillStyle = "rgba(255, 252, 244, 0.92)";
      for (const divX of [-0.325, 0.325]) {
        ctx.beginPath();
        ctx.moveTo(p0.cx + divX * p0.roadHalfW - divW0 * 0.5, p0.y);
        ctx.lineTo(p0.cx + divX * p0.roadHalfW + divW0 * 0.5, p0.y);
        ctx.lineTo(p1.cx + divX * p1.roadHalfW + divW1 * 0.5, p1.y + 1);
        ctx.lineTo(p1.cx + divX * p1.roadHalfW - divW1 * 0.5, p1.y + 1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Horizon soft atmospheric mist line
  const mist = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + 26);
  mist.addColorStop(0, "rgba(255, 244, 218, 0.42)");
  mist.addColorStop(1, "rgba(255, 244, 218, 0)");
  ctx.fillStyle = mist;
  ctx.fillRect(-20, horizonY - 12, width + 40, 38);

  // 4. Roadside props (trees, flags, fences, curve signs)
  const propCount = 10;
  for (let i = 0; i < propCount; i += 1) {
    const zNorm = ((i / propCount + state.roadScroll * 0.36) % 1 + 1) % 1;
    if (zNorm < 0.05) continue;

    for (const side of [-1, 1] as const) {
      const propSeed = i * 3 + (side > 0 ? 1 : 0);
      const xOffset = side * (1.28 + (propSeed % 3) * 0.14);
      const p = projectPoint(zNorm, xOffset, width, height, horizonY, state.curve);
      const kind = propSeed % 5;

      if (kind === 0 || kind === 3) {
        drawPineTree(ctx, p.x, p.y, p.scale * 56);
      } else if (kind === 1) {
        drawOakTree(ctx, p.x, p.y, p.scale * 54);
      } else if (kind === 2) {
        drawTrackFlag(ctx, p.x, p.y, p.scale * 48, side < 0 ? "#FF7139" : "#2563EB", state.timeSec + i);
      } else {
        drawCurveSign(ctx, p.x, p.y, p.scale * 38, state.curve);
      }
    }
  }

  // 5. Moving 3-lane answer gate on the asphalt
  if (state.gateVisible && state.gateZ > 0.06 && state.gateZ < 1.08) {
    drawAnswerGate(ctx, width, height, horizonY, state);
  }

  // 6. Checkered Start/Lap/Finish Arch Gantry
  if (state.archZ !== null && state.archZ > 0.05 && state.archZ < 1.12) {
    drawGantryArch(
      ctx,
      width,
      height,
      horizonY,
      state.curve,
      state.archZ,
      state.archLabel ?? "",
      state.archCheckered
    );
  }

  // 7. Rival karts sorted far → near
  const sortedRivals = [...state.rivals].sort((a, b) => a.z - b.z);
  for (const rival of sortedRivals) {
    if (rival.z < 0.08 || rival.z > 1.06) continue;
    const wobbleX = Math.sin(state.timeSec * 3.2 + rival.wobblePhase) * 0.02;
    const p = projectPoint(rival.z, rival.x + wobbleX, width, height, horizonY, state.curve);
    const bumpShake = rival.bumpTimer > 0 ? Math.sin(state.timeSec * 48) * 0.14 : 0;
    drawRivalKart(
      ctx,
      p.x,
      p.y,
      p.scale * (Math.min(width, 640) / 500),
      rival.bodyColor,
      rival.trimColor,
      rival.helmetColor,
      bumpShake,
      state.wheelPhase
    );
  }

  // 8. Speed lines around edges during Turbo!
  if (state.turboActive) {
    drawTurboSpeedLines(ctx, width, height, state.timeSec);
  }

  // 9. Particles behind player kart (flames, smoke, sparks)
  for (const pt of state.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = pt.kind === "confetti" ? Math.min(1, alpha * 1.4) : alpha;
    ctx.fillStyle = pt.color;
    if (pt.kind === "confetti") {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 10);
      ctx.fillRect(-pt.size, -pt.size * 0.45, pt.size * 2, pt.size * 0.9);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (pt.kind === "smoke" ? 1 + (1 - alpha) * 0.9 : alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Hero player kart anchored cleanly above mobile controls
  const playerBaseY = height * 0.805;
  const playerXpx = width * 0.5 + state.playerX * (width * 0.43);
  const kartScale = Math.max(0.74, Math.min(1.16, Math.min(width, 660) / 520));
  drawPlayerKart(ctx, playerXpx, playerBaseY, kartScale, state);

  // 11. Floating XP / Overtake / Lap popups right on canvas
  for (const pop of state.popups) {
    const ratio = Math.max(0, pop.life / pop.maxLife);
    const alpha = ratio > 0.25 ? 1 : ratio / 0.25;
    const py = pop.y * height - (1 - ratio) * 42;
    const px = pop.x * width;
    const fontSize = Math.round(Math.max(18, Math.min(28, width * 0.045)) * pop.scale);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${fontSize}px var(--font-sora), system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = pop.stroke;
    ctx.strokeText(pop.text, px, py);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, px, py);
    ctx.restore();
  }

  // 12. Subtle radial feedback flash on hit/turbo
  if (state.hitFlash > 0.01) {
    ctx.save();
    ctx.globalAlpha = state.hitFlash * 0.22;
    ctx.fillStyle = state.hitFlashColor;
    ctx.fillRect(-20, -20, width + 40, height + 40);
    ctx.restore();
  }

  ctx.restore();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(255, 253, 246, 0.92)";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.arc(24, -10, 26, 0, Math.PI * 2);
  ctx.arc(54, -4, 22, 0, Math.PI * 2);
  ctx.arc(74, 4, 16, 0, Math.PI * 2);
  ctx.arc(-18, 5, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMountainRange(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizonY: number,
  shift: number,
  colorBack: string,
  colorHighlight: string,
  heightFactor: number
) {
  ctx.fillStyle = colorBack;
  ctx.beginPath();
  ctx.moveTo(-40, horizonY + 4);
  const peaks = 6;
  for (let i = -1; i <= peaks + 1; i += 1) {
    const px = (i / peaks) * width + shift;
    const peakH = (i % 2 === 0 ? 52 : 34) * heightFactor;
    ctx.lineTo(px, horizonY - peakH);
    ctx.lineTo(px + width / (peaks * 2), horizonY + 4);
  }
  ctx.lineTo(width + 40, horizonY + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colorHighlight;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(-40, horizonY + 4);
  for (let i = -1; i <= peaks + 1; i += 1) {
    const px = (i / peaks) * width + shift + 20;
    const peakH = (i % 2 === 0 ? 34 : 24) * heightFactor;
    ctx.lineTo(px, horizonY - peakH);
    ctx.lineTo(px + width / (peaks * 2), horizonY + 4);
  }
  ctx.lineTo(width + 40, horizonY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawRollingHills(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizonY: number,
  shift: number,
  frontColor: string,
  backColor: string
) {
  ctx.fillStyle = backColor;
  ctx.beginPath();
  ctx.moveTo(-40, horizonY + 4);
  ctx.quadraticCurveTo(width * 0.2 + shift, horizonY - 36, width * 0.48 + shift, horizonY);
  ctx.quadraticCurveTo(width * 0.78 + shift, horizonY - 40, width + 40, horizonY + 2);
  ctx.lineTo(width + 40, horizonY + 12);
  ctx.lineTo(-40, horizonY + 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = frontColor;
  ctx.beginPath();
  ctx.moveTo(-40, horizonY + 4);
  ctx.quadraticCurveTo(width * 0.14 + shift * 1.15, horizonY - 22, width * 0.34 + shift * 1.15, horizonY + 2);
  ctx.quadraticCurveTo(width * 0.65 + shift * 1.15, horizonY - 26, width + 40, horizonY + 4);
  ctx.lineTo(width + 40, horizonY + 12);
  ctx.lineTo(-40, horizonY + 12);
  ctx.closePath();
  ctx.fill();
}

function drawPineTree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  // Shadow
  ctx.fillStyle = "rgba(18, 52, 22, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 2, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk
  ctx.fillStyle = "#7D4D2D";
  ctx.fillRect(-size * 0.08, -size * 0.24, size * 0.16, size * 0.26);
  // Rounded clay-style tiers
  const tiers = [
    { y: -size * 0.24, w: size * 0.46, h: size * 0.4, c: "#2E7D3F" },
    { y: -size * 0.5, w: size * 0.37, h: size * 0.38, c: "#3B954E" },
    { y: -size * 0.74, w: size * 0.26, h: size * 0.32, c: "#53B062" },
  ];
  for (const t of tiers) {
    ctx.fillStyle = t.c;
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(-t.w, t.y);
    ctx.quadraticCurveTo(0, t.y + size * 0.08, t.w, t.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawOakTree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(18, 52, 22, 0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 2, size * 0.4, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8B5A37";
  ctx.fillRect(-size * 0.09, -size * 0.38, size * 0.18, size * 0.4);
  ctx.fillStyle = "#3D9A4E";
  ctx.beginPath();
  ctx.arc(0, -size * 0.58, size * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5CC069";
  ctx.beginPath();
  ctx.arc(-size * 0.14, -size * 0.65, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrackFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  phase: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#E5E7EB";
  ctx.fillRect(-size * 0.04, -size * 1.15, size * 0.08, size * 1.15);
  const wave = Math.sin(phase * 5) * size * 0.08;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size * 0.04, -size * 1.12);
  ctx.quadraticCurveTo(size * 0.36, -size * 1.05 + wave, size * 0.64, -size * 0.96 - wave);
  ctx.lineTo(size * 0.04, -size * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFF7E6";
  ctx.beginPath();
  ctx.arc(0, -size * 1.17, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCurveSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  curve: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#6B7280";
  ctx.fillRect(-size * 0.06, -size * 0.65, size * 0.12, size * 0.65);
  roundRectPath(ctx, -size * 0.34, -size * 1.05, size * 0.68, size * 0.44, size * 0.08);
  ctx.fillStyle = "#FFF8EA";
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.strokeStyle = "#EA4C3A";
  ctx.stroke();

  const dir = curve >= 0 ? 1 : -1;
  ctx.fillStyle = "#EA4C3A";
  ctx.beginPath();
  ctx.moveTo(dir * size * 0.18, -size * 0.83);
  ctx.lineTo(-dir * size * 0.12, -size * 0.97);
  ctx.lineTo(-dir * size * 0.12, -size * 0.69);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGantryArch(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  curve: number,
  zNorm: number,
  label: string,
  checkered: boolean
) {
  const p = projectPoint(zNorm, 0, width, height, horizonY, curve);
  const archHalfW = p.roadHalfW * 1.12;
  const pillarW = Math.max(6, p.scale * 16);
  const archH = Math.max(30, p.scale * 128);
  const bannerH = Math.max(14, p.scale * 34);

  ctx.save();
  // Pillars
  ctx.fillStyle = "#E8E2D5";
  ctx.fillRect(p.cx - archHalfW - pillarW * 0.5, p.y - archH, pillarW, archH + 4);
  ctx.fillRect(p.cx + archHalfW - pillarW * 0.5, p.y - archH, pillarW, archH + 4);
  ctx.strokeStyle = "#2A241E";
  ctx.lineWidth = Math.max(1.2, p.scale * 2.5);
  ctx.strokeRect(p.cx - archHalfW - pillarW * 0.5, p.y - archH, pillarW, archH + 4);
  ctx.strokeRect(p.cx + archHalfW - pillarW * 0.5, p.y - archH, pillarW, archH + 4);

  // Overhead banner
  const bx = p.cx - archHalfW - pillarW * 0.5;
  const by = p.y - archH;
  const bw = archHalfW * 2 + pillarW;

  if (checkered) {
    const cols = 12;
    const rows = 2;
    const cw = bw / cols;
    const ch = bannerH / rows;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#202020" : "#FFFDF7";
        ctx.fillRect(bx + c * cw, by + r * ch, cw + 0.5, ch + 0.5);
      }
    }
    ctx.strokeStyle = "#202020";
    ctx.strokeRect(bx, by, bw, bannerH);

    // Painted checkered strip on asphalt too!
    const roadCh = Math.max(5, p.scale * 14);
    const roadCols = 10;
    const rcw = (p.roadHalfW * 2) / roadCols;
    for (let c = 0; c < roadCols; c += 1) {
      ctx.fillStyle = c % 2 === 0 ? "#FFFFFF" : "#1D2025";
      ctx.fillRect(p.cx - p.roadHalfW + c * rcw, p.y - roadCh * 0.5, rcw + 0.5, roadCh);
    }
  } else {
    ctx.fillStyle = "#FF7139";
    ctx.fillRect(bx, by, bw, bannerH);
    ctx.strokeStyle = "#202020";
    ctx.strokeRect(bx, by, bw, bannerH);
  }

  if (label && p.scale > 0.25) {
    ctx.fillStyle = checkered ? "#FF7139" : "#FFFFFF";
    const fontPx = Math.max(11, Math.min(28, bannerH * 0.62));
    ctx.font = `900 ${Math.round(fontPx)}px var(--font-sora), system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#202020";
    ctx.strokeText(label, p.cx, by + bannerH * 0.52);
    ctx.fillText(label, p.cx, by + bannerH * 0.52);
  }

  ctx.restore();
}

function drawAnswerGate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  state: RenderTrackState
) {
  const letters = ["A", "B", "C"] as const;
  const p = projectPoint(state.gateZ, 0, width, height, horizonY, state.curve);
  const padH = Math.max(10, p.scale * 34);
  const barH = Math.max(4, p.scale * 9);

  // Subtle horizontal finish strip connecting lanes
  ctx.fillStyle = "rgba(255, 250, 236, 0.28)";
  ctx.fillRect(p.cx - p.roadHalfW, p.y - barH * 0.5, p.roadHalfW * 2, barH);

  for (let i = 0; i < 3; i += 1) {
    const laneIdx = i as LaneIndex;
    const lanePt = projectPoint(
      state.gateZ,
      LANE_CENTERS[laneIdx],
      width,
      height,
      horizonY,
      state.curve
    );
    const padW = p.roadHalfW * 0.54;
    const isSel = state.selectedLane === laneIdx;

    let bg = "rgba(255, 253, 245, 0.9)";
    let border = "#78716C";
    let textColor = "#202020";
    let badgeText: string = letters[laneIdx];

    if (state.gateFeedback) {
      if (laneIdx === state.gateFeedback.correctLane) {
        bg = "rgba(197, 239, 84, 0.96)";
        border = "#2F6C10";
        textColor = "#1F3B0B";
        badgeText = "✓ " + letters[laneIdx];
      } else if (laneIdx === state.gateFeedback.selectedLane && !state.gateFeedback.isCorrect) {
        bg = "rgba(254, 202, 202, 0.96)";
        border = "#B91C1C";
        textColor = "#7F1D1D";
        badgeText = "✕ " + letters[laneIdx];
      } else {
        bg = "rgba(229, 231, 235, 0.55)";
        border = "#9CA3AF";
        textColor = "#6B7280";
      }
    } else if (isSel) {
      bg = "rgba(255, 113, 57, 0.95)";
      border = "#202020";
      textColor = "#FFFFFF";
    }

    ctx.save();
    roundRectPath(
      ctx,
      lanePt.x - padW * 0.5,
      lanePt.y - padH * 0.55,
      padW,
      padH,
      Math.max(4, p.scale * 10)
    );
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, p.scale * 3.5);
    ctx.strokeStyle = border;
    ctx.stroke();

    if (p.scale > 0.24) {
      const fSize = Math.max(10, Math.min(24, padH * 0.62));
      ctx.font = `900 ${Math.round(fSize)}px var(--font-sora), system-ui, sans-serif`;
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, lanePt.x, lanePt.y - padH * 0.04);
    }
    ctx.restore();
  }
}

function drawRivalKart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  bodyColor: string,
  trimColor: string,
  helmetColor: string,
  tilt: number,
  wheelPhase: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear chunky tires with rolling tread band
  const tread = Math.sin(wheelPhase * 2) > 0 ? "#2E3239" : "#15181E";
  for (const wx of [-31, 17]) {
    roundRectPath(ctx, wx, -12, 14, 24, 5);
    ctx.fillStyle = "#181B22";
    ctx.fill();
    ctx.fillStyle = tread;
    ctx.fillRect(wx + 2, -6, 10, 4);
    ctx.fillRect(wx + 2, 2, 10, 4);
  }

  // Body shell
  roundRectPath(ctx, -23, -18, 46, 30, 10);
  ctx.fillStyle = bodyColor;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#1E2228";
  ctx.stroke();

  // White/light center stripe
  ctx.fillStyle = trimColor;
  ctx.fillRect(-5, -17, 10, 28);

  // Spoiler
  roundRectPath(ctx, -25, -14, 50, 7, 3);
  ctx.fillStyle = trimColor;
  ctx.fill();
  ctx.strokeStyle = "#1E2228";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Driver helmet
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(0, -25, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1E2228";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Helmet highlight
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(-3.5, -29, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlayerKart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  state: RenderTrackState
) {
  const bob = Math.sin(state.timeSec * (state.turboActive ? 26 : 12)) * (state.turboActive ? 2.4 : 1.1);

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(state.playerTilt);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.36)";
  ctx.beginPath();
  ctx.ellipse(0, 26, 56, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Turbo twin roaring flame cones
  if (state.turboActive) {
    const flick = 1 + Math.sin(state.timeSec * 52) * 0.25;
    for (const ex of [-16, 16]) {
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.moveTo(ex - 9, 14);
      ctx.lineTo(ex + 9, 14);
      ctx.lineTo(ex, 48 * flick);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#FDE047";
      ctx.beginPath();
      ctx.moveTo(ex - 5, 14);
      ctx.lineTo(ex + 5, 14);
      ctx.lineTo(ex, 34 * flick);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Front slight-peek steering wheels
  const steerOffset = state.playerTilt * 16;
  ctx.fillStyle = "#161920";
  roundRectPath(ctx, -40 + steerOffset * 0.4, -26, 13, 18, 4);
  ctx.fill();
  roundRectPath(ctx, 27 + steerOffset * 0.4, -26, 13, 18, 4);
  ctx.fill();

  // Wide rear matte rubber tires with animated tread
  const treadShift = ((state.wheelPhase * 18) % 14 + 14) % 14;
  for (const wx of [-51, 31]) {
    roundRectPath(ctx, wx, -12, 20, 38, 7);
    ctx.fillStyle = "#181B22";
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#0F1217";
    ctx.stroke();

    // Tread grooves
    ctx.fillStyle = "#343944";
    for (let ty = -6; ty < 22; ty += 12) {
      const yPos = -8 + ((ty + treadShift) % 28);
      if (yPos >= -8 && yPos <= 20) {
        ctx.fillRect(wx + 3, yPos, 14, 3.5);
      }
    }
  }

  // Main rounded terracotta-orange chassis matching cover art
  roundRectPath(ctx, -37, -26, 74, 48, 16);
  ctx.fillStyle = "#EA6A3A";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#2A1B14";
  ctx.stroke();

  // Side matte fenders highlight
  roundRectPath(ctx, -42, -8, 14, 24, 6);
  ctx.fillStyle = "#D4572A";
  ctx.fill();
  ctx.strokeStyle = "#2A1B14";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  roundRectPath(ctx, 28, -8, 14, 24, 6);
  ctx.fillStyle = "#D4572A";
  ctx.fill();
  ctx.strokeStyle = "#2A1B14";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Twin cream racing stripes
  ctx.fillStyle = "#FFF7E8";
  ctx.fillRect(-10, -24, 7, 44);
  ctx.fillRect(3, -24, 7, 44);

  // Twin exhaust pipes
  for (const ex of [-16, 16]) {
    ctx.fillStyle = "#4B5563";
    roundRectPath(ctx, ex - 6, 12, 12, 12, 4);
    ctx.fill();
    ctx.strokeStyle = "#181B22";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Brake / tail lights glowing bright red when slowing down
  for (const lx of [-28, 18]) {
    ctx.fillStyle = state.brakeGlow > 0.15 ? "#FF2E43" : "#A61B29";
    roundRectPath(ctx, lx, 6, 10, 6, 3);
    ctx.fill();
    if (state.brakeGlow > 0.15) {
      ctx.fillStyle = `rgba(255, 46, 67, ${state.brakeGlow * 0.55})`;
      ctx.beginPath();
      ctx.arc(lx + 5, 9, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rear racing wing spoiler
  roundRectPath(ctx, -40, -19, 80, 11, 5);
  ctx.fillStyle = "#F5926B";
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "#2A1B14";
  ctx.stroke();

  // Fluttering scarf behind helmet
  const scarfWave = Math.sin(state.scarfPhase) * (state.turboActive ? 10 : 5);
  ctx.fillStyle = "#C5EF54";
  ctx.beginPath();
  ctx.moveTo(4, -27);
  ctx.quadraticCurveTo(18, -22 + scarfWave, 28, -14 + scarfWave * 1.4);
  ctx.lineTo(22, -8 + scarfWave * 1.4);
  ctx.quadraticCurveTo(12, -16 + scarfWave, 2, -21);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#2A1B14";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Driver shoulders
  roundRectPath(ctx, -18, -32, 36, 16, 7);
  ctx.fillStyle = "#202020";
  ctx.fill();

  // Golden helmet matching cover illustration
  const helmGrad = ctx.createRadialGradient(-6, -54, 4, 0, -45, 22);
  helmGrad.addColorStop(0, "#FFE58F");
  helmGrad.addColorStop(0.55, "#EBB53E");
  helmGrad.addColorStop(1, "#B87E14");
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -46, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = "#2A1B14";
  ctx.stroke();

  // Glossy specular shine on helmet
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-6.5, -53, 6.5, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Helmet rear racing decal stripe
  ctx.fillStyle = "#EA6A3A";
  ctx.fillRect(-3, -64, 6, 14);

  ctx.restore();
}

function drawTurboSpeedLines(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number
) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 252, 235, 0.55)";
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2 + Math.sin(timeSec * 3 + i) * 0.08;
    const dist = 0.24 + ((timeSec * 3.8 + i * 0.27) % 0.45);
    const rx = Math.cos(angle);
    const ry = Math.sin(angle);
    const x0 = width * 0.5 + rx * width * dist;
    const y0 = height * 0.55 + ry * height * dist;
    const x1 = width * 0.5 + rx * width * (dist + 0.14);
    const y1 = height * 0.55 + ry * height * (dist + 0.14);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}
