/* Drawings for each skill, plus the rangoli engine shared by the board and the badge. */
const P = { sun: "#ffc21a", rani: "#e5186e", ink: "#241a78", sky: "#27c2f0", white: "#fff" };
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const bg = (c) => `<path fill="${c}" d="M0 0H300V200H0Z"/>`;

const ART = {
  knitting: () => `${bg(P.sky)}<ellipse cx="156" cy="180" rx="86" ry="9" fill="#1493c0"/><g stroke-linecap="round" stroke-width="8"><path d="M78 22L190 150" stroke="#8a4b22"/><path d="M232 18L120 150" stroke="#c98046"/></g><circle cx="78" cy="22" r="10" fill="${P.sun}"/><circle cx="232" cy="18" r="10" fill="${P.sun}"/>
    <circle cx="152" cy="112" r="68" fill="${P.rani}"/><path d="M196 60A68 68 0 0 1 104 160A74 74 0 0 0 196 60Z" fill="#b80f56"/><g fill="none" stroke="#ff8fbd" stroke-width="4" stroke-linecap="round">${rep(4, i => `<path d="M${92 + i * 13} ${92 - i * 11}Q${150 + i * 8} ${84 - i * 6} ${190 + i * 5} ${150 - i * 15}"/>`)}${rep(3, i => `<path d="M${96 + i * 8} ${128 + i * 14}Q${124 + i * 9} ${112 + i * 12} ${146 + i * 12} ${122 + i * 16}"/>`)}</g><path d="M206 154C240 190 262 150 300 172" fill="none" stroke="${P.rani}" stroke-width="5"/>`,
  cooking: () => `${bg("#ff6a1f")}<g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round">${rep(3, i => `<path d="M${112 + i * 38} 54q-13 -13 0 -24t0 -22"/>`)}</g><ellipse cx="150" cy="184" rx="104" ry="8" fill="#c9480a"/><path d="M62 104H36V124H66M238 104H264V124H234" fill="none" stroke="${P.ink}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M58 86H242V142Q242 180 204 180H96Q58 180 58 142Z" fill="${P.rani}"/><path d="M200 86H242V142Q242 180 204 180H176Q200 170 200 130Z" fill="#b80f56"/><rect x="48" y="74" width="204" height="17" rx="8" fill="${P.ink}"/><path d="M80 106V138" stroke="#ff8fbd" stroke-width="8" stroke-linecap="round"/><path d="M126 62H174V74H126Z" fill="${P.sun}"/>`,
  baking: () => `${bg(P.sun)}<ellipse cx="150" cy="188" rx="72" ry="7" fill="#e09a00"/><path d="M88 112H212L194 186H106Z" fill="${P.ink}"/>${rep(5, i => `<path d="M${106 + i * 22} 112L${115 + i * 17.5} 186" stroke="#5a4cc0" stroke-width="6"/>`)}<path d="M80 114C68 84 96 74 102 74C98 50 124 44 130 46C132 26 168 26 172 46C188 44 204 58 198 74C216 76 230 92 220 114Q150 128 80 114Z" fill="${P.rani}"/><path d="M172 46C188 44 204 58 198 74C216 76 230 92 220 114Q196 120 172 121C204 100 176 84 180 72C178 60 172 52 172 46Z" fill="#b80f56"/><g fill="none" stroke="#ff8fbd" stroke-width="5" stroke-linecap="round"><path d="M100 92Q140 104 168 90M116 64Q142 74 160 62"/></g><circle cx="150" cy="24" r="13" fill="#c1121f"/><circle cx="146" cy="20" r="4" fill="#fff"/><path d="M152 12Q158 2 172 4" fill="none" stroke="#167a3e" stroke-width="4"/>`,
  stitching: () => `${bg("#0f8f9c")}<path d="M0 172H300V200H0Z" fill="#0a646d"/><path d="M52 40Q52 28 64 28H226Q250 28 250 54V150H200V92H104V108H64Q52 108 52 96Z" fill="#fff"/><path d="M226 28Q250 28 250 54V150H226Z" fill="#cfd8e6"/><rect x="38" y="148" width="224" height="24" rx="6" fill="${P.ink}"/><path d="M84 108V146" stroke="#6b7690" stroke-width="5"/><path d="M72 108H96V120H72Z" fill="#8d98b0"/><circle cx="252" cy="70" r="20" fill="${P.sun}"/><circle cx="252" cy="70" r="7" fill="${P.ink}"/><rect x="132" y="6" width="26" height="22" fill="${P.rani}"/><path d="M128 4H162M128 28H162" stroke="#8a4b22" stroke-width="6"/><path d="M145 16Q90 8 84 108" fill="none" stroke="${P.rani}" stroke-width="2.5"/><path d="M0 152Q40 136 92 147L84 188Q40 176 0 194Z" fill="${P.rani}"/><path d="M4 174Q40 160 84 168" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="9 7"/><g transform="translate(166 60)" fill="${P.rani}">${rep(6, i => `<ellipse cy="-11" rx="5" ry="8" transform="rotate(${i * 60})"/>`)}<circle r="5" fill="${P.sun}"/></g>`,
  candle: () => `${bg(P.ink)}<circle cx="150" cy="62" r="84" fill="#3a2d9c"/><circle cx="150" cy="58" r="50" fill="#5a4cc0"/><ellipse cx="150" cy="186" rx="84" ry="8" fill="#160f52"/><path d="M150 16C172 46 166 72 150 76C134 72 128 46 150 16Z" fill="${P.sun}"/><path d="M150 44C160 58 158 70 150 72C142 70 140 58 150 44Z" fill="#fff"/><path d="M150 70V92" stroke="#160f52" stroke-width="4"/>
    <path d="M96 88H204V176Q204 186 194 186H106Q96 186 96 176Z" fill="#fff"/><path d="M178 88H204V176Q204 186 194 186H168Q178 186 178 176Z" fill="#d9d4f5"/><ellipse cx="150" cy="89" rx="54" ry="9" fill="#ffe9ad"/><g transform="translate(140 138)" fill="${P.rani}">${rep(8, i => `<ellipse cy="-15" rx="6" ry="11" transform="rotate(${i * 45})"/>`)}<circle r="7" fill="${P.sun}"/></g><g stroke="#167a3e" stroke-width="3">${[[232, -6], [252, 8], [48, -8]].map(([x, r]) => `<g transform="rotate(${r} ${x} 184)"><path d="M${x} 184V112"/>${rep(5, i => `<ellipse cx="${x + (i % 2 ? 5 : -5)}" cy="${108 + i * 10}" rx="6" ry="8" fill="#a98bf0" stroke="none"/>`)}</g>`).join("")}</g>`,
  crochet: () => `${bg(P.rani)}<g transform="translate(138 100)">${rep(8, i => `<g transform="rotate(${i * 45})"><circle cy="-60" r="25" fill="${P.sky}"/><circle cy="-60" r="18" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="7 5"/></g>`)}<circle r="48" fill="${P.sun}"/>${rep(12, i => `<path d="M0 -24V-42" stroke="#e08a00" stroke-width="5" stroke-linecap="round" transform="rotate(${i * 30})"/>`)}<circle r="20" fill="#fff"/><circle r="8" fill="${P.rani}"/></g><path d="M216 122C236 154 270 134 262 104" fill="none" stroke="${P.sky}" stroke-width="6"/><path d="M280 194L226 44Q220 24 236 24Q246 26 242 38" fill="none" stroke="#ffe0a0" stroke-width="9" stroke-linecap="round"/>`,
  mehendi: () => `${bg("#ffd3e5")}<g fill="#d98d5f"><path d="M112 204C112 176 98 158 92 138L62 104C50 88 66 76 80 88L104 110L98 46C97 26 120 26 122 46L128 88L132 24C133 6 156 6 157 24L158 88L170 32C174 14 196 18 192 38L184 96L202 58C210 42 228 50 222 68L200 136C196 164 190 180 192 204Z"/></g><g fill="none" stroke="#7a2412" stroke-width="3.5" stroke-linecap="round"><circle cx="149" cy="134" r="8" fill="#7a2412"/><circle cx="149" cy="134" r="16"/>${rep(10, i => `<path d="M149 114q7 -9 0 -14q-7 5 0 14" transform="rotate(${i * 36} 149 134)"/>`)}<path d="M108 178Q150 192 194 178M110 188Q150 202 194 188"/>${[[110, 52], [144, 32], [181, 42], [212, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/><path d="M${x - 8} ${y + 12}q8 8 15 0M${x - 7} ${y + 21}q7 8 13 0"/>`).join("")}</g><g transform="translate(252 156) rotate(38)"><path d="M-16 -40H16L0 44Z" fill="${P.ink}"/><path d="M2 -40H16L0 44Z" fill="#160f52"/><path d="M-18 -48H18V-36H-18Z" fill="${P.sun}"/></g>`,
  painting: () => `${bg("#fff3cf")}<path d="M20 60Q80 20 140 44T280 34" fill="none" stroke="${P.sky}" stroke-width="20" stroke-linecap="round"/><ellipse cx="146" cy="186" rx="104" ry="8" fill="#e8d59a"/><path d="M42 122C36 66 104 44 164 54C230 64 254 108 230 138C214 156 186 134 172 150C160 166 178 182 142 184C90 186 46 164 42 122Z" fill="#c98046"/><path d="M42 122C46 156 90 176 142 174C160 173 163 168 163 166C163 178 162 183 142 184C90 186 46 164 42 122Z" fill="#8a4b22"/><circle cx="196" cy="120" r="12" fill="#fff3cf"/><g>${[[78, 112, P.rani], [104, 82, P.sun], [142, 74, P.sky], [180, 82, "#5ed14a"], [86, 146, P.ink], [126, 154, "#ff6a1f"]].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="12" fill="${c}"/><circle cx="${x - 5}" cy="${y - 4}" r="3" fill="#fff"/>`).join("")}</g><g transform="translate(262 116) rotate(24)"><path d="M-6 -90H6V24H-6Z" fill="${P.rani}"/><path d="M-8 24H8V46H-8Z" fill="#b4bccb"/><path d="M-8 46H8Q12 66 0 86Q-12 66 -8 46Z" fill="${P.sky}"/></g>`,
};
const drawArt = (k) => `<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(ART[k] || ART.painting)()}</svg>`;

/* ---------- rangoli ----------
   A stroke is { t: line|petal|dot, c: colour, n: slices, w: size, p: [[x,y],…] }, coordinates -1…1. */
const PIGMENTS = [["White", "#ffffff"], ["Marigold", "#ffb800"], ["Rani pink", "#ff2e86"], ["Sky", "#27c2f0"], ["Orange", "#ff6a1f"], ["Leaf", "#5ed14a"]];
const grain = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

const Rangoli = {
  piece(g, R, s, i) {
    const [x, y] = s.p[i], q = s.p[i - 1] || s.p[i], w = s.w * R;
    g.fillStyle = g.strokeStyle = s.c; g.lineCap = "round";
    for (let k = 0; k < s.n; k++) for (const m of [1, -1]) {
      g.save(); g.rotate(k * 2 * Math.PI / s.n); g.scale(1, m);
      if (s.t === "line") {
        g.lineWidth = w; g.beginPath(); g.moveTo(q[0] * R, q[1] * R); g.lineTo(x * R, y * R + .01); g.stroke();
      } else if (s.t === "dot") {
        g.beginPath(); g.arc(x * R, y * R, w, 0, 7); g.fill();
      } else {
        g.translate(x * R, y * R); g.rotate(Math.atan2(y, x));
        g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w * .3, -w * .8, w * .5, -w * .6, w, 0); g.bezierCurveTo(w * .5, w * .6, -w * .3, w * .8, -w, 0); g.fill();
      }
      g.restore();
      // loose powder around the edge
      const spread = s.t === "line" ? w * 1.5 : w * 1.15;
      g.save(); g.rotate(k * 2 * Math.PI / s.n); g.globalAlpha = .7;
      for (let j = 0; j < 3; j++) {
        const a = grain(i * 31 + k * 7 + j + m) * 6.3, d = spread * (.7 + grain(i * 17 + k * 3 + j * 5 + m) * .5);
        g.beginPath(); g.arc(x * R + d * Math.cos(a), y * R * m + d * Math.sin(a), R * .0032, 0, 7); g.fill();
      }
      g.restore();
    }
  },
  paint(g, cx, cy, R, strokes) {
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = P.ink; g.fill(); g.clip(); g.translate(cx, cy);
    for (const s of strokes) for (let i = 0; i < s.p.length; i++) this.piece(g, R, s, i);
    g.restore();
  },
  make(first) {
    const any = (a) => a[Math.floor(Math.random() * a.length)], cols = PIGMENTS.map(p => p[1]);
    const n = first ? 8 : any([6, 8, 10, 12]), out = [], at = (r, a) => [r * Math.cos(a), r * Math.sin(a)], half = Math.PI / n;
    let ci = first ? 0 : Math.floor(Math.random() * 6); const col = () => cols[ci++ % 6];
    const curve = (r, d, w) => out.push({ t: "line", c: col(), n, w, p: Array.from({ length: 15 }, (_, i) => at(r + d * Math.cos(i / 14 * Math.PI), i / 14 * half)) });
    const stamp = (t, r, a, w) => out.push({ t, c: col(), n, w, p: [at(r, a)] });
    const v = () => first ? 1 : .8 + Math.random() * .35;
    stamp("petal", .15, 0, .1 * v()); stamp("dot", .0, 0, .045);
    curve(.31, .045 * v(), .02);
    stamp("petal", .46, 0, .115 * v()); stamp("petal", .45, half, .07 * v());
    curve(.63, .05 * (first ? 1 : any([1, -1])), .028); stamp("dot", .5, half * .5, .016);
    stamp("petal", .8, half, .11 * v()); stamp("petal", .82, 0, .075 * v()); stamp("petal", .8, half, .05);
    curve(.93, -.025, .018); stamp("dot", .71, half * .42, .02);
    return out;
  },
};
