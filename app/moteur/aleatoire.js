// Hasard reproductible : même graine, même suite. Interdit d'utiliser Math.random ailleurs.
export function creerAlea(graine) {
  let a = typeof graine === 'number' ? graine >>> 0 : hacher(String(graine));
  const suivant = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  suivant.entre = (min, max) => min + (max - min) * suivant();
  return suivant;
}

export function hacher(texte) {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return h >>> 0;
}
