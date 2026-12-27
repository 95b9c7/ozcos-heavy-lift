import { GEAR } from "../config/cards";
import { PACK, type TierId } from "../config/packs";

/** Wrapper drawings, and pictures for the cosmetics that have no 3D model. All original vector art. */

interface Wrap {
  /** Body gradient stops, top to bottom. */
  body: string[];
  trim: [string, string];
  ink: string;
  text: string;
  ball: [string, string];
  /** Drawn behind the emblem and in front of the wrapper colour. */
  back: string;
  /** Drawn around the baseball. */
  emblem: string;
}
const star = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<path ${extra} fill="${fill}" d="M${Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const k = i % 2 ? r * 0.44 : r;
    return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
  }).join("L")}Z"/>`;
const bat = (turn: number, fill: string, line: string) =>
  `<path transform="rotate(${turn} 100 132)" d="M94 58q6-7 12 0l2 62-4 74h2v7H94v-7h2l-4-74z" fill="${fill}" stroke="${line}" stroke-width="3.500"/>`;
const sparkle = (x: number, y: number, r: number, fill: string, delay: number) =>
  `<path class="tw" style="animation-delay:${delay}s" fill="${fill}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`;

const WRAPS: Record<TierId, Wrap> = {
  rookie: {
    body: ["#d9b27c", "#c2935a", "#a97b45"],
    trim: ["#f3f6fa", "#a9b4c2"],
    ink: "#3a2412",
    text: "#fff6e3",
    ball: ["#fffaf0", "#d8322f"],
    // Worn cardboard: fibres, a faded pennant and rounded print edges.
    back: `<g stroke="#8a6234" stroke-width="1" opacity=".4">${Array.from({ length: 16 }, (_, i) => `<path d="M${((i * 37) % 190) + 4} ${((i * 61) % 200) + 40}h${8 + ((i * 7) % 16)}"/>`).join("")}</g>
      <path d="M22 84h156v96H22z" fill="#f3e0b5" stroke="#3a2412" stroke-width="3"/><path d="M22 84h156v12H22zM22 168h156v12H22z" fill="#b5442e"/>`,
    emblem: bat(38, "#d9a05b", "#3a2412") + bat(-38, "#d9a05b", "#3a2412"),
  },
  minor: {
    body: ["#4fd884", "#1f9a4e", "#0f6b34"],
    trim: ["#d6ffe0", "#6fd592"],
    ink: "#083a1c",
    text: "#ffffff",
    ball: ["#ffffff", "#1f9a4e"],
    // Outfield mowing stripes under a rising sun.
    back: `<g opacity=".32" fill="#caffd8">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M100 190L${-40 + i * 44} 60h22z"/>`).join("")}</g><path d="M14 176q86-38 172 0v34H14z" fill="#0c5529"/>`,
    emblem: `<path d="M100 60l58 34v62l-58 38-58-38V94z" fill="#0f6b34" stroke="#d6ffe0" stroke-width="5"/>`,
  },
  major: {
    body: ["#5aa0ff", "#1f58c8", "#0e2f86"],
    trim: ["#e6f1ff", "#8bb8f5"],
    ink: "#081a4a",
    text: "#ffffff",
    ball: ["#ffffff", "#d8322f"],
    back: `<g fill="#0b2a78" opacity=".85"><path d="M14 210V150h16v-24h18v30h12v-50h20v44h12V96h22v58h12v-34h18v26h14v-14h14v78z"/></g><g fill="#ffe08a">${Array.from({ length: 14 }, (_, i) => `<path d="M${22 + ((i * 23) % 152)} ${160 + ((i * 11) % 40)}h4v5h-4z"/>`).join("")}</g>`,
    emblem: `<circle cx="100" cy="126" r="62" fill="#0e2f86" stroke="#e6f1ff" stroke-width="5"/><circle cx="100" cy="126" r="54" fill="none" stroke="#d8322f" stroke-width="4"/>`,
  },
  allstar: {
    body: ["#ff9ae8", "#9a4fe0", "#4a6bff"],
    trim: ["#fff0fd", "#d8a8ff"],
    ink: "#2c0a56",
    text: "#ffffff",
    ball: ["#ffffff", "#8038d0"],
    back: `<g opacity=".5">${["#7dfff0", "#fff59a", "#ff9ad8", "#9ad0ff"].map((f, i) => `<path fill="${f}" opacity=".55" d="M${-30 + i * 58} 210L${50 + i * 58} 40h26L${-4 + i * 58} 210z"/>`).join("")}</g>${star(38, 84, 10, "#fff")}${star(164, 92, 8, "#fff")}${star(32, 182, 7, "#fff")}${star(170, 178, 11, "#fff")}`,
    emblem: star(
      100,
      126,
      78,
      "#ffd24a",
      'stroke="#2c0a56" stroke-width="5" stroke-linejoin="round"',
    ),
  },
  hof: {
    body: ["#3a3a44", "#16161c", "#08080b"],
    trim: ["#ffe9a8", "#c98a10"],
    ink: "#050507",
    text: "#ffd766",
    ball: ["#fff3cf", "#c98a10"],
    back: `<g fill="none" stroke="#f2b52a" stroke-width="2.500"><path d="M16 48h168v156H16z"/><path d="M22 54h156v144H22z" opacity=".5"/></g><g fill="#f2b52a"><path d="M34 82L100 56l66 26v8H34zM34 176h132v10H34z"/>${[42, 66, 124, 148].map((x) => `<path d="M${x} 94h12v78h-12z"/>`).join("")}</g>`,
    emblem: `<circle cx="100" cy="134" r="46" fill="#16161c" stroke="#ffe9a8" stroke-width="4"/>${Array.from(
      { length: 12 },
      (_, i) => {
        const a = 0.35 + (i % 6) * 0.38;
        const s = i < 6 ? 1 : -1;
        return `<ellipse cx="${(100 + s * Math.sin(a) * 58).toFixed(1)}" cy="${(134 + Math.cos(a) * 58).toFixed(1)}" rx="11" ry="4.500" fill="#f2b52a" stroke="#16161c" transform="rotate(${((s * (90 - (a * 180) / Math.PI) + (s > 0 ? -50 : 230)) % 360).toFixed(0)} ${(100 + s * Math.sin(a) * 58).toFixed(1)} ${(134 + Math.cos(a) * 58).toFixed(1)})"/>`;
      },
    ).join("")}`,
  },
  cosmic: {
    body: ["#2b1a78", "#12083f", "#3a0f5e"],
    trim: ["#c9fbff", "#8a6bff"],
    ink: "#07031c",
    text: "#ffffff",
    ball: ["#fdfaff", "#7a3fd0"],
    back: `<g class="neb"><ellipse cx="60" cy="96" rx="80" ry="40" fill="#ff4fc0" opacity=".34"/><ellipse cx="140" cy="164" rx="84" ry="46" fill="#38c8ff" opacity=".34"/><ellipse cx="100" cy="130" rx="60" ry="70" fill="#8a5bff" opacity=".45"/></g>${Array.from({ length: 34 }, (_, i) => `<circle cx="${10 + ((i * 53) % 180)}" cy="${42 + ((i * 89) % 164)}" r="${i % 5 ? 0.9 : 1.7}" fill="#fff"/>`).join("")}${sparkle(40, 72, 11, "#fff", 0)}${sparkle(164, 86, 8, "#7df9ff", 0.7)}${sparkle(30, 176, 7, "#ff8af0", 1.3)}${sparkle(168, 190, 10, "#fff", 0.4)}`,
    emblem: `<ellipse class="orb" cx="100" cy="126" rx="80" ry="24" fill="none" stroke="#7df9ff" stroke-width="6" transform="rotate(-18 100 126)"/>`,
  },
};
/** The ring in front of the ball, so it passes both behind and before it. */
const FRONT: Partial<Record<TierId, string>> = {
  cosmic: `<path d="M24 150.7A80 24 -18 0 0 176 101.3" fill="none" stroke="#c9fbff" stroke-width="6" stroke-linecap="round"/>`,
};

let made = 0;
const crimp = (y: number, dir: 1 | -1) =>
  Array.from(
    { length: 24 },
    (_, i) => `L${8 + (i + 0.5) * 7.67} ${y + dir * (i % 2 ? 0 : 6)}`,
  ).join("");

/** `part` cuts the wrapper along the tear line, for the opening animation. */
export function packArt(tier: TierId, part: "all" | "top" | "rest" = "all"): string {
  const w = WRAPS[tier];
  const id = `pk${made++}`;
  const stitches = [0, 1]
    .map((s) => {
      const d = s ? "M126 100q-19 26 0 52" : "M74 100q19 26 0 52";
      return `<path d="${d}" fill="none" stroke="${w.ball[1]}" stroke-width="3"/><path d="${d}" fill="none" stroke="${w.ball[1]}" stroke-width="10" stroke-dasharray="2.500 6"/>`;
    })
    .join("");
  const clip =
    part === "all"
      ? ""
      : `<clipPath id="${id}t"><path d="${part === "top" ? "M0 0H200V38L186 44 170 36 152 45 133 37 116 46 97 37 80 45 62 36 44 44 24 37 10 45 0 39Z" : "M0 39L10 45 24 37 44 44 62 36 80 45 97 37 116 46 133 37 152 45 170 36 186 44 200 38V290H0Z"}"/></clipPath>`;
  return `<svg class="wrap w-${tier}" viewBox="0 0 200 280" role="img" aria-label="${PACK[tier].name}"><defs>
    <linearGradient id="${id}b" x1="0" y1="0" x2=".35" y2="1">${w.body.map((c, i) => `<stop offset="${i / (w.body.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".09" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".38" stop-color="#fff" stop-opacity=".3"/><stop offset=".47" stop-color="#fff" stop-opacity="0"/><stop offset=".88" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
    <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${w.trim[1]}"/><stop offset=".3" stop-color="${w.trim[0]}"/><stop offset=".55" stop-color="${w.trim[1]}"/><stop offset=".8" stop-color="${w.trim[0]}"/><stop offset="1" stop-color="${w.trim[1]}"/></linearGradient>
    <clipPath id="${id}c"><path d="M8 12${crimp(6, 1)}L192 12V268${crimp(274, -1)
      .split("L")
      .slice(1)
      .reverse()
      .map((p) => "L" + p)
      .join("")}L8 268Z"/></clipPath>${clip}</defs>
    <g ${part === "all" ? "" : `clip-path="url(#${id}t)"`}><g clip-path="url(#${id}c)">
      <path d="M0 0h200v280H0z" fill="url(#${id}b)"/>${w.back}
      ${w.emblem}<circle cx="100" cy="126" r="34" fill="${w.ball[0]}" stroke="${w.ink}" stroke-width="4"/>${stitches}${FRONT[tier] ?? ""}
      <path d="M0 0h200v30H0zM0 252h200v28H0z" fill="url(#${id}m)"/><g stroke="${w.ink}" stroke-opacity=".28" stroke-width="1.500">${Array.from({ length: 31 }, (_, i) => `<path d="M${11 + i * 6} 6v22M${11 + i * 6} 254v22"/>`).join("")}</g>
      <path d="M0 206h200v38H0z" fill="${w.ink}"/><path d="M0 206h200v3H0zM0 241h200v3H0z" fill="${w.trim[0]}"/>
      <text x="100" y="233" text-anchor="middle" font-family="Lilita One, Arial Black, sans-serif" font-size="${PACK[tier].short.length > 10 ? 23 : 27}" letter-spacing="1" fill="${w.text}">${PACK[tier].short.toUpperCase()}</text>
      <path d="M0 0h200v280H0z" fill="url(#${id}s)"/></g></g></svg>`;
}

const css = (n: number) => "#" + n.toString(16).padStart(6, "0");

/** Trails and hit effects are motion, so their picture is a drawn moment of it. */
export function drawLook(id: string, cv: HTMLCanvasElement): boolean {
  const def = GEAR[id];
  if (def.slot !== "trail" && def.slot !== "impact") return false;
  const l = def.look;
  const colors = (l.colors ?? [l.main, l.accent]).map(css);
  cv.width = cv.height = 256;
  const g = cv.getContext("2d")!;
  // Fixed scatter, so a card always looks the same.
  let s = id.length * 977 + id.charCodeAt(2);
  const rnd = () => ((s = (s * 16807) % 2147483647) % 10000) / 10000;
  const dot = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  const twinkle = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const k = i % 2 ? r * 0.28 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.fill();
  };
  const ball = (x: number, y: number, r: number) => {
    dot(x, y, r + 4, "#1b2036");
    dot(x, y, r, "#fffaf0");
    g.strokeStyle = "#d8322f";
    g.lineWidth = r * 0.12;
    for (const k of [-1, 1]) {
      g.beginPath();
      g.arc(x + k * r * 1.25, y, r * 0.86, k > 0 ? 2.35 : -0.8, k > 0 ? 3.95 : 0.8);
      g.stroke();
    }
  };
  if (def.slot === "trail") {
    const path = (t: number): [number, number] => [22 + t * 164, 214 - Math.sin(t * 1.35) * 142];
    if (l.kind === "ribbon")
      colors.forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = 11;
        g.lineCap = "round";
        g.beginPath();
        for (let t = 0; t <= 1; t += 0.05) {
          const [x, y] = path(t);
          g.lineTo(x + (i - 2.5) * 5, y + (i - 2.5) * 9);
        }
        g.stroke();
      });
    else
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const [x, y] = path(t);
        g.globalAlpha = 0.25 + t * 0.7;
        dot(
          x,
          y,
          4 + t * 20,
          colors[Math.min(colors.length - 1, Math.floor((1 - t) * colors.length))],
        );
      }
    g.globalAlpha = 1;
    if (l.kind !== "ribbon" && l.kind !== "ball")
      for (let i = 0; i < 26; i++) {
        const [x, y] = path(rnd());
        const px = x + (rnd() - 0.6) * 70;
        const py = y + (rnd() - 0.3) * 70;
        const c = colors[i % colors.length];
        if (l.kind === "stars") twinkle(px, py, 5 + rnd() * 11, c);
        else dot(px, py, 2 + rnd() * (l.kind === "dust" ? 10 : 5), c);
      }
    const [x, y] = path(1);
    ball(x + 8, y - 4, 32);
    return true;
  }
  const rays = (n: number, r0: number, r1: number, c: string, w: number) => {
    g.fillStyle = c;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      const far = r1 * (i % 2 ? 0.72 : 1);
      g.beginPath();
      g.moveTo(128 + Math.cos(a - w) * r0, 128 + Math.sin(a - w) * r0);
      g.lineTo(128 + Math.cos(a) * far, 128 + Math.sin(a) * far);
      g.lineTo(128 + Math.cos(a + w) * r0, 128 + Math.sin(a + w) * r0);
      g.fill();
    }
  };
  if (l.kind === "puff") {
    for (let i = 0; i < 22; i++) {
      const a = Math.PI + rnd() * Math.PI;
      const d = 30 + rnd() * 70;
      dot(128 + Math.cos(a) * d * 1.1, 186 + Math.sin(a) * d * 0.7, 14 + rnd() * 20, colors[i % 2]);
    }
  } else if (l.kind === "nova") {
    rays(18, 34, 120, colors[2], 0.2);
    rays(14, 30, 96, colors[1], 0.22);
    g.lineWidth = 7;
    for (const [i, r] of [58, 88].entries()) {
      g.strokeStyle = colors[i * 3] ?? "#fff";
      g.beginPath();
      g.arc(128, 128, r, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 16; i++) twinkle(30 + rnd() * 196, 30 + rnd() * 196, 5 + rnd() * 9, "#fff");
  } else {
    rays(14, 26, 74, "#ffffff", 0.2);
    for (let i = 0; i < 44; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 52 + rnd() * 62;
      const x = 128 + Math.cos(a) * d;
      const y = 128 + Math.sin(a) * d;
      const c = colors[i % colors.length];
      if (l.kind === "coins") {
        if (i > 22) continue;
        dot(x, y, 14, "#1b2036");
        dot(x, y, 11.5, c);
        dot(x, y, 6.5, "#fff2b8");
        continue;
      }
      g.save();
      g.translate(x, y);
      g.rotate(l.kind === "shards" ? a + Math.PI / 2 : rnd() * 6);
      g.fillStyle = c;
      if (l.kind === "shards") {
        g.beginPath();
        g.moveTo(-6, 12);
        g.lineTo(0, -20 - rnd() * 14);
        g.lineTo(6, 12);
        g.fill();
      } else g.fillRect(-6, -4, 13, 8);
      g.restore();
    }
  }
  ball(128, 128, 30);
  return true;
}
