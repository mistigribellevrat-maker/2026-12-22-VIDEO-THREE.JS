// Lecture du code réel de l'atelier (décors, effets, matières) : rien n'est recopié ici.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DOSSIER_APP, RACINE } from '../serveur/commun.mjs';

const importer = async (...morceaux) => {
  const chemin = join(DOSSIER_APP, ...morceaux);
  try { return await import(pathToFileURL(chemin).href); } catch (erreur) {
    throw new Error('Impossible de lire ' + chemin + ' : ' + erreur.message + ' (corrige ce fichier, puis lance « verifier-code »).');
  }
};

export const sansAccents = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Les matières sont facultatives : app/matieres/index.js, sinon un export par défaut par fichier.
async function lireMatieres() {
  const dossier = join(DOSSIER_APP, 'matieres');
  if (!existsSync(dossier)) return {};
  const trouvees = {};
  const garder = (m) => { if (m && typeof m === 'object' && typeof m.id === 'string' && typeof m.nom === 'string') trouvees[m.id] = m; };
  if (existsSync(join(dossier, 'index.js'))) {
    for (const valeur of Object.values(await importer('matieres', 'index.js'))) {
      if (Array.isArray(valeur)) valeur.forEach(garder);
      else if (valeur?.id) garder(valeur);
      else if (valeur && typeof valeur === 'object') Object.values(valeur).forEach(garder);
    }
  }
  if (!Object.keys(trouvees).length) {
    for (const nom of readdirSync(dossier)) if (nom.endsWith('.js') && nom !== 'index.js') garder((await importer('matieres', nom)).default);
  }
  return trouvees;
}

export async function charger() {
  const [{ themes }, { effets }, chronologie, surfaces] = await Promise.all([
    importer('themes', 'index.js'), importer('effets', 'index.js'), importer('moteur', 'chronologie.js'), importer('moteur', 'surfaces.js'),
  ]);
  return { themes, effets, chronologie, roles: surfaces.ROLES, matieres: await lireMatieres() };
}

const ficheReglages = (liste) => (liste ?? []).map(({ id, nom, min, max, pas, defaut }) => ({ id, nom, min, max, pas, defaut }));
const ficheElement = (e) => ({
  id: e.id, nom: e.nom, motCle: e.motCle, explication: e.explication, etiquettes: e.etiquettes ?? [],
  roles: e.roles ?? [], reglages: ficheReglages(e.parametres),
});
// Un effet né d'une matière reprend ses étiquettes. « effet » d'une matière = l'effet qui la montre.
const ficheEffet = (e, matieres) => ({ ...ficheElement(e), ...(e.matiere && { matiere: true, etiquettes: matieres[e.id]?.etiquettes ?? [] }) });
const ficheMatiere = (m) => ({ ...ficheElement(m), effet: m.effet ?? m.id });

// Caméra qui montre chaque effet : celle du projet d'exemple du décor.
export function camerasConseillees(theme) {
  const conseil = {};
  for (const p of theme.projet?.plans ?? []) if (p.effet) conseil[p.effet] ??= p.camera;
  return conseil;
}

export async function catalogue({ theme = null, mots = [] } = {}) {
  const { themes, effets, matieres } = await charger();
  if (theme && !themes[theme]) throw new Error('Décor inconnu : ' + theme + ' (disponibles : ' + Object.keys(themes).join(', ') + ').');
  const cherches = mots.map(sansAccents);
  const garde = (fiche) => { const texte = sansAccents(JSON.stringify(fiche)); return cherches.every((m) => texte.includes(m)); };
  const choisis = theme ? [themes[theme]] : Object.values(themes);
  const permis = new Set(choisis.flatMap((t) => t.effets));
  const utile = (m) => !theme || permis.has(m.effet ?? m.id);
  return {
    decors: choisis.map((t) => ({
      id: t.id, nom: t.nom,
      cameras: Object.entries(t.cameras).map(([id, c]) => ({ id, nom: c.nom })),
      effets: t.effets, camerasConseillees: camerasConseillees(t),
    })).filter((d) => theme || garde(d)),
    effets: Object.values(effets).filter((e) => !theme || permis.has(e.id)).map((e) => ficheEffet(e, matieres)).filter(garde),
    matieres: Object.values(matieres).filter(utile).map(ficheMatiere).filter(garde),
  };
}

// ---------- Contrôle du code (FORMATS.md §2, §6, §7) ----------
const INTERDITS = [
  [/\bMath\s*\.\s*random\b/, 'Math.random', 'utilise ctx.alea(\'graine\') ou creerAlea de moteur/aleatoire.js'],
  [/\bnew\s+Date\b|\bDate\s*\.\s*now\b|\bDate\s*\(/, 'Date', 'l\'image ne dépend que de (projet, t)'],
  [/\bperformance\s*\.\s*now\b/, 'performance.now', 'utilise le temps t reçu par animer ou mettreAJour'],
  [/\brequestAnimationFrame\b/, 'requestAnimationFrame', 'seule la page d\'aperçu possède une horloge'],
  [/\bsetTimeout\b|\bsetInterval\b/, 'setTimeout / setInterval', 'aucune tâche différée : tout se déduit de t'],
  [/\bgetRandomValues\b|\brandomUUID\b/, 'hasard du système', 'utilise creerAlea de moteur/aleatoire.js'],
];

function fichiersJs(dossier) {
  if (!existsSync(dossier)) return [];
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiersJs(join(dossier, e.name)) : e.name.endsWith('.js') ? [join(dossier, e.name)] : []);
}

// Efface les commentaires en gardant les numéros de ligne.
const sansCommentaires = (code) => code
  .replace(/\/\*[\s\S]*?\*\//g, (bloc) => bloc.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');

export async function verifierCode(verifierExemple) {
  const erreurs = [], avertissements = [];
  const note = (liste, ou, quoi, corriger) => liste.push({ ou, quoi, corriger });
  let nombre = 0;
  for (const partie of ['moteur', 'themes', 'effets', 'matieres']) {
    for (const fichier of fichiersJs(join(DOSSIER_APP, partie))) {
      nombre++;
      sansCommentaires(readFileSync(fichier, 'utf8')).split('\n').forEach((ligne, i) => {
        for (const [motif, nom, correction] of INTERDITS) {
          if (motif.test(ligne)) note(erreurs, relative(RACINE, fichier).replaceAll('\\', '/') + ':' + (i + 1), 'interdit : ' + nom, correction);
        }
      });
    }
  }

  let code;
  try { code = await charger(); } catch (erreur) {
    note(erreurs, 'app', erreur.message, 'corrige le fichier cité');
    return { erreurs, avertissements, fichiersLus: nombre };
  }
  const { themes, effets, matieres, roles } = code;

  const controlerElement = (e, ou) => {
    for (const champ of ['id', 'nom', 'motCle', 'explication']) if (!e[champ]) note(erreurs, ou, 'champ « ' + champ + ' » manquant', 'ajoute-le (FORMATS.md §6)');
    for (const role of e.roles ?? []) if (!roles.includes(role)) note(erreurs, ou, 'rôle inconnu « ' + role + ' »', 'rôles : ' + roles.join(', '));
    const vus = new Set();
    for (const p of e.parametres ?? []) {
      if (vus.has(p.id)) note(erreurs, ou, 'réglage « ' + p.id + ' » déclaré deux fois', 'garde une seule déclaration');
      vus.add(p.id);
      if (!(p.min < p.max && p.pas > 0 && p.defaut >= p.min && p.defaut <= p.max)) note(erreurs, ou, 'réglage « ' + p.id + ' » incohérent (min, max, pas, defaut)', 'il faut min < max, pas > 0 et defaut entre les deux');
    }
  };

  for (const nom of readdirSync(join(DOSSIER_APP, 'effets'))) {
    if (!nom.endsWith('.js') || nom === 'index.js') continue;
    const id = nom.slice(0, -3);
    if (!effets[id]) note(erreurs, 'app/effets/' + nom, 'effet non inscrit sous l\'identifiant « ' + id + ' »', 'inscris-le dans app/effets/index.js avec id = nom du fichier');
  }
  for (const e of Object.values(effets).filter((x) => !x.matiere)) {
    const ou = 'app/effets/' + e.id + '.js';
    controlerElement(e, ou);
    for (const f of ['installer', 'mettreAJour', 'liberer']) if (typeof e[f] !== 'function') note(erreurs, ou, 'fonction « ' + f + ' » manquante', 'ajoute-la (FORMATS.md §6)');
    if (!Object.values(themes).some((t) => t.effets.includes(e.id))) note(avertissements, ou, 'effet proposé par aucun décor', 'ajoute-le à la liste effets d\'un thème');
  }
  for (const m of Object.values(matieres)) {
    const ou = 'app/matieres (' + m.id + ')';
    controlerElement(m, ou);
    if (!m.glsl && !m.photo) note(erreurs, ou, 'champ « glsl » ou « photo » manquant', 'ajoute-le (FORMATS.md §6)');
    if (m.photo) for (const s of ['couleur', 'relief']) if (!existsSync(join(DOSSIER_APP, 'photos', m.photo + '-' + s + '.jpg'))) note(erreurs, ou, 'image app/photos/' + m.photo + '-' + s + '.jpg absente', 'ajoute-la (FORMATS.md §6)');
    if (m.effet && !effets[m.effet]) note(erreurs, ou, 'champ effet : effet inconnu « ' + m.effet + ' »', 'corrige ou retire le champ « effet »');
  }
  const dossierMatieres = join(DOSSIER_APP, 'matieres');
  if (existsSync(dossierMatieres)) {
    for (const nom of readdirSync(dossierMatieres)) {
      if (nom.endsWith('.js') && nom !== 'index.js' && !matieres[nom.slice(0, -3)]) note(erreurs, 'app/matieres/' + nom, 'matière non inscrite sous l\'identifiant « ' + nom.slice(0, -3) + ' »', 'inscris-la dans app/matieres/index.js avec id = nom du fichier');
    }
  }

  for (const e of readdirSync(join(DOSSIER_APP, 'themes'), { withFileTypes: true })) {
    if (e.isDirectory() && !themes[e.name]) note(erreurs, 'app/themes/' + e.name, 'décor non inscrit sous l\'identifiant « ' + e.name + ' »', 'inscris-le dans app/themes/index.js avec id = nom du dossier');
  }
  for (const t of Object.values(themes)) {
    const ou = 'app/themes/' + t.id + '/theme.js';
    if (!t.nom) note(erreurs, ou, 'champ « nom » manquant', 'ajoute-le');
    if (typeof t.construire !== 'function') note(erreurs, ou, 'fonction « construire » manquante', 'FORMATS.md §7');
    for (const [id, c] of Object.entries(t.cameras ?? {})) {
      const point = (p) => Array.isArray(p?.position) && Array.isArray(p?.cible) && p.fov > 0;
      if (!point(c.de) || (c.a && !point(c.a))) note(erreurs, ou, 'caméra « ' + id + ' » incomplète', 'il faut de: { position, cible, fov } et a facultatif de même forme');
    }
    for (const id of t.effets) if (!effets[id]) note(erreurs, ou, 'effet inconnu « ' + id + ' »', 'retire-le ou crée app/effets/' + id + '.js');
    if (!t.projet) { note(erreurs, ou, 'projet d\'exemple manquant', 'ajoute le champ projet'); continue; }
    if (t.projet.theme !== t.id) note(erreurs, ou, 'le projet d\'exemple vise le décor « ' + t.projet.theme + ' »', 'mets theme: \'' + t.id + '\'');
    const controle = await verifierExemple(t.projet);
    for (const [liste, source] of [[erreurs, controle.erreurs], [avertissements, controle.avertissements]]) {
      for (const p of source) note(liste, ou + ' exemple, ' + p.ou, p.quoi, p.corriger);
    }
  }
  return { erreurs, avertissements, fichiersLus: nombre };
}
