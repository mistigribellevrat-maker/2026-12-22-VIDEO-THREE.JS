// Petits outils d'interface : création d'éléments, messages, confirmation.
export const $ = (id) => document.getElementById(id);

export function el(balise, proprietes = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(proprietes)) {
    if (valeur === undefined || valeur === null) continue;
    if (cle === 'class') e.className = valeur;
    else if (cle.startsWith('on')) e.addEventListener(cle.slice(2), valeur);
    else if (cle in e && typeof valeur !== 'string') e[cle] = valeur;
    else e.setAttribute(cle, valeur);
  }
  e.append(...enfants.filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}

let minuterie = 0;
export function message(texte, erreur = false) {
  const zone = $('message');
  zone.textContent = texte;
  zone.className = erreur ? 'erreur' : '';
  zone.hidden = false;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { zone.hidden = true; }, erreur ? 8000 : 4500);
}

export function confirmer(titre, texte, action) {
  const boite = $('confirmation');
  return new Promise((resoudre) => {
    const finir = (oui) => { boite.close(); resoudre(oui); };
    boite.replaceChildren(
      el('h2', {}, titre),
      el('p', {}, texte),
      el('div', { class: 'actions' },
        el('button', { onclick: () => finir(false), autofocus: true }, 'Garder'),
        el('button', { class: 'danger', onclick: () => finir(true) }, action)),
    );
    boite.oncancel = () => resoudre(false);
    boite.showModal();
  });
}

export const secondes = (s) => (Math.round(s * 10) / 10).toLocaleString('fr-FR') + ' s';
