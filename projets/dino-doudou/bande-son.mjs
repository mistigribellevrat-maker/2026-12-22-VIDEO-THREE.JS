// Fabrique audio/musique.wav : pas, rugissements, percussions et final. Calé sur l'histoire du décor « poursuite ».
// Lancer : node bande-son.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const F = 48000, DUREE = 28, N = F * DUREE, G = new Float32Array(N), D = new Float32Array(N);
let graine = 7;
const hasard = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 2147483648 - 1; };
const V = 6.2, TAU = Math.PI * 2;

// pose un son : f(t local, avancement 0..1) → échantillon
function son(debut, duree, volume, f, pan = 0) {
  const a = Math.round(debut * F), n = Math.round(duree * F);
  for (let i = Math.max(0, -a); i < n && a + i < N; i++) {
    const s = f(i / F, i / n) * volume;
    G[a + i] += s * Math.min(1, 1 - pan); D[a + i] += s * Math.min(1, 1 + pan);
  }
}
const filtre = (k) => { let y = 0; return (x) => (y += k * (x - y)); };
const boum = (t, v) => { const f = filtre(0.05); let p = 0; son(t, 0.5, v, (x) => { p += TAU * (38 + 70 * Math.exp(-x * 28)) / F; return Math.sin(p) * Math.exp(-x * 8) + f(hasard()) * 1.6 * Math.exp(-x * 16); }); };
const tac = (t, v, k = 0.5, d = 40, pan = 0) => { const f = filtre(k); son(t, 0.12, v, (x) => f(hasard()) * Math.exp(-x * d), pan); };
const tambour = (t, v, h) => { let p = 0; son(t, 0.3, v, (x) => { p += TAU * h * (1 + 0.6 * Math.exp(-x * 40)) / F; return Math.sin(p) * Math.exp(-x * 14); }); };
const note = (t, h, d, v, pan = 0) => son(t, d, v, (x) => (Math.sin(TAU * h * x) + 0.35 * Math.sin(TAU * h * 2 * x) * Math.exp(-x * 6) + 0.12 * Math.sin(TAU * h * 4 * x) * Math.exp(-x * 14)) * Math.exp(-x * 3.2) * Math.min(1, x * 300), pan);
const basse = (t, h, d, v) => { const f = filtre(0.09); son(t, d, v, (x, k) => f(((x * h) % 1) * 2 - 1) * Math.min(1, x * 120) * (1 - k) ** 0.6); };
function rugit(t, d, v) {
  let p = 0, q = 0; const f = filtre(0.16), g = filtre(0.3);
  son(t, d, v, (x, k) => {
    const env = Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.5, h = 62 + 60 * Math.sin(Math.PI * k ** 0.6) + 5 * Math.sin(x * 41);
    p += h / F; q += h * 1.51 / F;
    const gorge = ((p % 1) * 2 - 1) + 0.6 * ((q % 1) * 2 - 1);
    return Math.tanh((f(gorge) * 1.5 + g(hasard()) * 1.3) * (0.7 + 0.3 * Math.sin(TAU * 27 * x)) * 1.8) * env;
  });
}

// ----- mêmes formules que theme.js -----
const parcours = (t) => { const d = 1.3, u = Math.min(1, Math.max(0, (t - 18) / d)); return V * (Math.min(t, 18) + d * (u - (u ** 3 - u ** 4 / 2))); };
const E = [[0, -15], [2.8, -7.2], [4.5, -5.9], [6.2, -6.0], [9, -5.7], [11.5, -5.4], [14.5, -6.2], [18, -6.4], [19.4, -5.7], [30, -5.7]];
const ecart = (t) => { let i = 0; while (i < E.length - 2 && t > E[i + 1][0]) i++; let k = Math.min(1, Math.max(0, (t - E[i][0]) / (E[i + 1][0] - E[i][0]))); k = k * k * (3 - 2 * k); return E[i][1] + (E[i + 1][1] - E[i][1]) * k; };

// pas du dinosaure et de l'enfant, posés quand le pied touche le sol
let a = Math.floor(parcours(0) + ecart(0)) , b = 0;
a = Math.floor((parcours(0) + ecart(0)) / 2.3);
for (let i = 0; i < 19.4 * 1000; i++) {
  const t = i / 1000, x = Math.floor((parcours(t) + ecart(t)) / 2.3), y = Math.floor(parcours(t) / 1.35);
  if (x > a) { a = x; boum(t, Math.min(0.85, 0.25 + t * 0.12) * (t > 11.8 && t < 14.7 ? 1.25 : 1)); }
  if (y > b) { b = y; if (!(t > 15.9 && t < 16.5)) tac(t, 0.22, 0.25, 55, y & 1 ? -0.25 : 0.25); }
}

// percussions et basse de poursuite : 0 à 18 s, double-croches à 160 à la minute
const TEMPS = 60 / 160;
for (let n = 0; n * TEMPS / 2 < 17.9; n++) {
  const t = n * TEMPS / 2, m = n % 16, fort = Math.min(1, 0.45 + t / 9);
  if ([0, 3, 6, 8, 11, 14].includes(m)) tambour(t, 0.3 * fort, m % 8 ? 118 : 82);
  if ([4, 12].includes(m)) { tambour(t, 0.22 * fort, 190); tac(t, 0.25 * fort, 0.7, 22, 0.1); }
  tac(t, 0.07 * fort, 0.95, 70, 0.35);
  const accord = [55, 55, 65.4, 51.9][Math.floor(n / 16) % 4];
  if (m % 2 === 0) basse(t, accord * (m % 8 === 6 ? 1.5 : 1), TEMPS * 0.8, 0.36 * fort);
  if (t > 6 && [0, 3, 6].includes(m)) note(t, accord * 8 * (m === 3 ? 1.189 : 1), 0.3, 0.05, -0.3);
}
rugit(1.55, 1.4, 0.4);
rugit(6.5, 2.2, 0.62);
rugit(12.2, 1.2, 0.34);
rugit(19.3, 1.2, 0.3);
// saut : petit sifflement qui monte ; tronc qui craque
{ let p = 0; son(15.9, 0.6, 0.16, (x, k) => { p += TAU * (320 + 900 * Math.sin(Math.PI * k * 0.6)) / F; return Math.sin(p) * Math.sin(Math.PI * k); }); }
let c = 15.9; const tronc = parcours(16.22); while (parcours(c) + ecart(c) + 1.1 < tronc) c += 1 / 500;
for (let i = 0; i < 9; i++) tac(c + i * 0.028 + 0.01 * hasard(), 0.75 * 0.8 ** i, 0.6, 30, hasard() * 0.4);
boum(c, 0.7);
// freinage, puis silence inquiet : battements de cœur
{ const f = filtre(0.35); son(18.1, 1.1, 0.3, (x, k) => f(hasard()) * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(x * 210))); }
for (const t of [19.75, 19.95, 20.55, 20.75, 21.3, 21.5]) tambour(t, 0.42, 48);
// doudou lancé, attrapé, puis petite mélodie de boîte à musique
note(21.7, 659.3, 0.6, 0.13); note(21.88, 880, 0.8, 0.13);
{ let p = 0; son(22.5, 0.72, 0.1, (x, k) => { p += TAU * (500 + 700 * Math.sin(Math.PI * k)) / F; return Math.sin(p) * Math.sin(Math.PI * k); }); }
tac(23.25, 0.3, 0.12, 25);
[[0, 523.3], [0.3, 659.3], [0.6, 784], [0.9, 1046.5], [1.35, 880], [1.65, 1046.5], [1.95, 784], [2.4, 698.5], [2.7, 880], [3.0, 784], [3.3, 659.3], [3.75, 1046.5]].forEach(([d, h], i) => note(23.45 + d, h, 1.3, 0.17, i % 2 ? 0.25 : -0.25));
[[0, 130.8], [0.6, 196], [1.35, 174.6], [1.95, 261.6], [2.4, 146.8], [3.0, 196], [3.75, 130.8]].forEach(([d, h]) => note(23.45 + d, h, 1.4, 0.16));

// niveau : crête à -1 dB, avec une saturation douce
let crete = 0;
for (let i = 0; i < N; i++) { G[i] = Math.tanh(G[i] * 1.1); D[i] = Math.tanh(D[i] * 1.1); crete = Math.max(crete, Math.abs(G[i]), Math.abs(D[i])); }
const o = Buffer.alloc(44 + N * 4), k = 0.89 / crete * 32767;
o.write('RIFF', 0); o.writeUInt32LE(36 + N * 4, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22);
o.writeUInt32LE(F, 24); o.writeUInt32LE(F * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { o.writeInt16LE(Math.round(G[i] * k), 44 + i * 4); o.writeInt16LE(Math.round(D[i] * k), 46 + i * 4); }
const dossier = join(dirname(fileURLToPath(import.meta.url)), 'audio');
mkdirSync(dossier, { recursive: true });
writeFileSync(join(dossier, 'musique.wav'), o);
console.log('audio/musique.wav, ' + DUREE + ' s');
