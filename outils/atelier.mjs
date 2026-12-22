#!/usr/bin/env node
// Point d'entrée unique de l'Atelier 3D en ligne de commande (pensé pour un LLM). Voir FORMATS.md §10.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const AIDE = `Atelier 3D en ligne de commande : des vidéos verticales 1080×1920 à partir d'un fichier projet.json.

  node outils/atelier.mjs <commande> [arguments] [--json]

Marche à suivre pour une idée de vidéo :
  catalogue  →  nouveau  →  modifier projets/<id>/projet.json  →  verifier  →  planche / avant-apres
  →  voir (la personne valide)  →  exporter

Commandes (<projet> = identifiant dans projets/ ou chemin d'un JSON) :
  catalogue [mots...] [--theme <id>]  décors (caméras, effets), effets et matières (rôles, réglages bornés) ;
                                      les mots filtrent (tous requis, accents ignorés)
  nouveau <id> --theme <id> --nom "…" crée projets/<id>/projet.json depuis l'exemple du décor (n'écrase rien)
  verifier <projet>                   erreurs et avertissements du projet, textes mesurés à l'écran
  verifier-code                       contrôle moteur, décors, effets, matières et projets d'exemple
  planche <projet> [--images 16] [--de s] [--a s]
                                      une planche JPG d'instants horodatés (1 à 48 images)
  image <projet> --t <secondes>       une image PNG 1080×1920
  avant-apres <projet>                chaque effet du projet : avant et après côte à côte
  mesurer <projet|décor>              appels de dessin, triangles, console, déterminisme
  matiere <id> [--regler nom=valeur]  aperçu d'une matière (--regler répétable)
  voir [projet|décor] [--sans-ouvrir] ouvre la page de validation dans le navigateur (rend la main aussitôt)
  exporter <id>                       fabrique le MP4 dans videos/, le contrôle et en tire une planche

--qualite cinema|export (planche, image, avant-apres, mesurer, exporter) : « cinema » ajoute flou d'objectif et de
mouvement, ombres de contact, lumière renvoyée et halo. Par défaut : cinema sur une carte graphique dédiée, sinon export.

Sortie : première ligne OK ou ÉCHEC, une ligne par problème (où : quoi → comment corriger),
chemins absolus des fichiers produits. Code de sortie 0 (aucune erreur) ou 1.
--json : un seul objet { ok, commande, erreurs, avertissements, fichiers, infos, … }.
Images jetables dans apercus/<projet>/, remplacées à chaque appel. Une commande à la fois par projet.
Format du projet : FORMATS.md §4. Outils de rendu absents : node serveur/installer.mjs`;

const BOOLEENS = ['json', 'sans-ouvrir', 'aide', 'help'];
const OPTIONS = {
  catalogue: ['theme'], nouveau: ['theme', 'nom'], verifier: [], 'verifier-code': [], planche: ['images', 'de', 'a', 'qualite'],
  image: ['t', 'qualite'], 'avant-apres': ['qualite'], mesurer: ['qualite'], matiere: ['regler'], voir: ['sans-ouvrir'], exporter: ['qualite'],
};
const QUALITES_IMAGE = ['export', 'cinema'];

function lireArguments(argv) {
  const mots = [], options = { regler: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') { options.aide = true; continue; }
    if (!a.startsWith('--')) { mots.push(a); continue; }
    const egal = a.indexOf('=');
    const nom = egal < 0 ? a.slice(2) : a.slice(2, egal);
    let valeur = egal < 0 ? undefined : a.slice(egal + 1);
    if (BOOLEENS.includes(nom)) { options[nom] = true; continue; }
    if (valeur === undefined) valeur = argv[++i];
    if (valeur === undefined || valeur.startsWith('--')) throw new Error('Il manque la valeur de --' + nom + '.');
    if (nom === 'regler') options.regler.push(valeur); else options[nom] = valeur;
  }
  return { commande: mots.shift(), mots, options };
}

function nombre(options, nom) {
  if (options[nom] === undefined) return undefined;
  const v = Number(String(options[nom]).replace(',', '.'));
  if (!Number.isFinite(v)) throw new Error('--' + nom + ' attend un nombre, reçu « ' + options[nom] + ' ».');
  return v;
}

async function nouveau(id, { theme, nom }) {
  const { DOSSIER_PROJETS } = await import('../serveur/commun.mjs');
  const { enregistrer, idValide } = await import('../serveur/projets.mjs');
  const { charger } = await import('./catalogue.mjs');
  const { themes } = await charger();
  const liste = Object.keys(themes).join(', ');
  if (!id || !idValide(id)) throw new Error('Identifiant refusé : ' + (id ?? '(absent)') + '. Lettres minuscules, chiffres et tirets (64 au plus, pas de nom réservé de Windows).');
  if (!theme || !Object.hasOwn(themes, theme)) throw new Error('--theme obligatoire, parmi : ' + liste + '.');
  if (!nom?.trim() || nom.length > 100) throw new Error('--nom obligatoire, de 1 à 100 caractères.');
  await mkdir(DOSSIER_PROJETS, { recursive: true });
  const dossier = join(DOSSIER_PROJETS, id);
  try { await mkdir(dossier); } catch (erreur) {
    if (erreur.code !== 'EEXIST') throw erreur;
    throw new Error('Le projet « ' + id + ' » existe déjà (' + dossier + ') : choisis un autre identifiant.');
  }
  try { await enregistrer(id, { nom, projet: structuredClone(themes[theme].projet) }); } catch (erreur) {
    await rm(dossier, { recursive: true, force: true });
    throw erreur;
  }
  return { erreurs: [], avertissements: [], fichiers: [join(dossier, 'projet.json')], infos: ['Projet « ' + nom.trim() + ' » créé depuis l\'exemple du décor ' + theme + '. Modifie ce fichier puis lance « verifier ' + id + ' ».'] };
}

function texteCatalogue(c) {
  const reglages = (l) => l.map((r) => '      ' + r.id + ' : ' + r.min + ' à ' + r.max + ', pas ' + r.pas + ', défaut ' + r.defaut + ' (' + r.nom + ')');
  const element = (e) => [
    '  ' + e.id + ' — ' + e.nom + ' [' + e.motCle + '] ; rôles : ' + (e.roles.join(', ') || 'toute la scène'),
    '    ' + e.explication + (e.etiquettes.length ? ' Étiquettes : ' + e.etiquettes.join(', ') + '.' : ''),
    ...reglages(e.reglages),
  ];
  const lignes = [];
  if (c.decors.length) lignes.push('DÉCORS');
  for (const d of c.decors) {
    lignes.push('  ' + d.id + ' — ' + d.nom,
      '    caméras : ' + d.cameras.map((x) => x.id + ' (' + x.nom + ')').join(', '),
      '    effets (caméra conseillée) : ' + d.effets.map((e) => e + (d.camerasConseillees[e] ? ' (' + d.camerasConseillees[e] + ')' : '')).join(', '));
  }
  const ecrits = c.effets.filter((e) => !e.matiere);
  if (ecrits.length) lignes.push('EFFETS (champ "effet" d\'un plan, réglages dans "parametres")', ...ecrits.flatMap(element));
  // Une matière sans effet écrit à la main est elle-même un effet de même identifiant.
  const matieres = c.matieres.flatMap((m) => {
    const [titre, ...suite] = element(m);
    return [titre + (m.effet === m.id ? '' : ' ; montrée par l\'effet « ' + m.effet + ' »'), ...suite];
  });
  if (matieres.length) lignes.push('MATIÈRES (utilisables comme "effet" si le décor les liste ci-dessus)', ...matieres);
  return lignes.length ? lignes : ['Rien ne correspond à cette recherche.'];
}

async function executer({ commande, mots, options }) {
  const cible = mots[0];
  const surplus = commande === 'catalogue' ? [] : mots.slice(commande === 'verifier-code' ? 0 : 1);
  if (surplus.length) throw new Error('Argument en trop : ' + surplus.join(' ') + ' (mets des guillemets autour d\'un texte avec des espaces).');
  for (const nom of Object.keys(options)) {
    const vide = nom === 'regler' && !options.regler.length;
    if (!vide && nom !== 'json' && !OPTIONS[commande].includes(nom)) throw new Error('Option inconnue pour « ' + commande + ' » : --' + nom + '.');
  }
  const { qualite } = options;
  if (qualite !== undefined && !QUALITES_IMAGE.includes(qualite)) throw new Error('--qualite : ' + QUALITES_IMAGE.join(' ou ') + '.');
  switch (commande) {
    case 'catalogue': {
      const { catalogue } = await import('./catalogue.mjs');
      const c = await catalogue({ theme: options.theme, mots });
      return { erreurs: [], avertissements: [], ...c, infos: options.json ? [] : texteCatalogue(c) };
    }
    case 'nouveau': return nouveau(cible, options);
    case 'verifier': return (await import('./images.mjs')).verifier(cible);
    case 'verifier-code': {
      const { verifierCode } = await import('./catalogue.mjs');
      const { verifierStatique } = await import('./projet.mjs');
      const r = await verifierCode(verifierStatique);
      return { ...r, infos: [r.fichiersLus + ' fichiers lus.'] };
    }
    case 'planche': return (await import('./images.mjs')).planche(cible, { images: nombre(options, 'images'), de: nombre(options, 'de'), a: nombre(options, 'a'), qualite });
    case 'image': {
      if (options.t === undefined) throw new Error('image demande --t <secondes>.');
      return (await import('./images.mjs')).uneImage(cible, { t: nombre(options, 't'), qualite });
    }
    case 'avant-apres': return (await import('./images.mjs')).avantApres(cible, { qualite });
    case 'mesurer': return (await import('./images.mjs')).mesurer(cible, { qualite });
    case 'matiere': return (await import('./matiere.mjs')).matiere(cible, options);
    case 'voir': return (await import('./voir.mjs')).voir(cible, { sansOuvrir: options['sans-ouvrir'] });
    case 'exporter': return (await import('./export.mjs')).exporter(cible, { qualite });
  }
}

function afficher(commande, r, json) {
  const ok = !r.erreurs.length;
  if (json) {
    console.log(JSON.stringify({ ok, commande, ...r }));
  } else {
    const n = r.erreurs.length, m = r.avertissements.length;
    const lignes = [(ok ? 'OK' : 'ÉCHEC') + ' ' + commande + (n || m ? ' : ' + n + ' erreur(s), ' + m + ' avertissement(s)' : '')];
    const probleme = (type) => (p) => type + ' ' + p.ou + ' : ' + p.quoi + (p.corriger ? ' → ' + p.corriger : '');
    lignes.push(...r.erreurs.map(probleme('ERREUR')), ...r.avertissements.map(probleme('ATTENTION')), ...(r.infos ?? []), ...(r.fichiers ?? []).map((f) => 'Fichier : ' + f));
    console.log(lignes.join('\n'));
  }
  process.exitCode = ok ? 0 : 1;
}

const json = process.argv.includes('--json');
let commande = null;
try {
  const demande = lireArguments(process.argv.slice(2));
  commande = demande.commande;
  if (!commande || commande === 'aide' || demande.options.aide || demande.options.help) console.log(AIDE);
  else if (!Object.hasOwn(OPTIONS, commande)) throw new Error('Commande inconnue : ' + commande + '. Lance « node outils/atelier.mjs » sans argument pour l\'aide.');
  else afficher(commande, await executer(demande), json);
} catch (erreur) {
  afficher(commande ?? 'atelier', { erreurs: [{ ou: commande ?? 'arguments', quoi: erreur.message }], avertissements: [] }, json);
}
