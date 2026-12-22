// Lecture et vérification d'un projet (sans navigateur ; la mesure des textes est dans images.mjs).
import { existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { DOSSIER_PROJETS } from '../serveur/commun.mjs';
import { idValide, verifierContenu } from '../serveur/projets.mjs';
import { camerasConseillees, charger } from './catalogue.mjs';

const objet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const slug = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'projet';

// « cible » : identifiant d'un projet de projets/, ou chemin d'un fichier JSON.
export async function lireProjet(cible) {
  if (!cible) throw new Error('Il manque le projet : donne son identifiant ou le chemin de son fichier JSON.');
  const parId = idValide(cible) ? join(DOSSIER_PROJETS, cible, 'projet.json') : null;
  let chemin = parId && existsSync(parId) ? parId : resolve(cible);
  if (!existsSync(chemin)) {
    throw new Error('Projet introuvable : ' + (parId ?? chemin) + '. Crée-le avec « nouveau <id> --theme <id> --nom "..." » ou donne le chemin d\'un JSON.');
  }
  if (statSync(chemin).isDirectory()) chemin = join(chemin, 'projet.json');
  let contenu;
  try { contenu = JSON.parse((await readFile(chemin, 'utf8')).replace(/^\uFEFF/, '')); } catch (erreur) {
    throw new Error(chemin + ' : JSON illisible (' + erreur.message + ').');
  }
  const enveloppe = objet(contenu?.projet);
  const dansProjets = basename(chemin) === 'projet.json' && resolve(dirname(dirname(chemin))) === resolve(DOSSIER_PROJETS);
  return {
    chemin,
    dossier: dirname(chemin),
    id: dansProjets ? basename(dirname(chemin)) : null,
    etiquette: slug(basename(chemin) === 'projet.json' ? basename(dirname(chemin)) : basename(chemin, '.json')),
    enveloppe,
    nom: enveloppe ? contenu.nom : null,
    projet: enveloppe ? contenu.projet : contenu,
  };
}

/**
 * Erreurs et avertissements qui se voient sans dessiner.
 * « dossier » : dossier du projet (pour les sons) ; null pour un projet d'exemple.
 */
export async function verifierStatique(projet, { dossier = null, enveloppe = false, nom = null } = {}) {
  const { themes, effets, chronologie } = await charger();
  const erreurs = [], avertissements = [];
  const erreur = (ou, quoi, corriger) => erreurs.push({ ou, quoi, corriger });
  const alerte = (ou, quoi, corriger) => avertissements.push({ ou, quoi, corriger });
  const fin = () => ({ erreurs, avertissements });

  if (!objet(projet)) { erreur('projet', 'le contenu n\'est pas un objet', 'voir FORMATS.md §4'); return fin(); }
  if (enveloppe && (typeof nom !== 'string' || !nom.trim() || nom.length > 100)) erreur('nom', 'nom absent ou de plus de 100 caractères', 'donne un "nom" de 1 à 100 caractères');
  if (projet.version !== 1) erreur('version', 'version ' + JSON.stringify(projet.version) + ' non reconnue', 'écris "version": 1');
  const theme = themes[projet.theme];
  if (!theme) erreur('theme', 'décor inconnu : ' + JSON.stringify(projet.theme), 'choisis parmi ' + Object.keys(themes).join(', '));
  const f = projet.format;
  if (f && !(f.largeur === 1080 && f.hauteur === 1920 && f.ips === 30)) erreur('format', 'seul le 1080×1920 à 30 i/s est produit', 'écris "format": { "largeur": 1080, "hauteur": 1920, "ips": 30 }');
  if (!Array.isArray(projet.plans) || !projet.plans.length || projet.plans.length > 100) {
    erreur('plans', 'il faut entre 1 et 100 plans', 'ajoute des plans (FORMATS.md §4)');
    return fin();
  }

  const premiers = {};
  let total = 0, dureesBonnes = true;
  projet.plans.forEach((plan, i) => {
    const ou = 'plan ' + (i + 1);
    if (!objet(plan)) { dureesBonnes = false; return erreur(ou, 'le plan n\'est pas un objet', 'voir FORMATS.md §4'); }
    if (!(Number.isFinite(plan.duree) && plan.duree > 0)) {
      dureesBonnes = false;
      erreur(ou, 'durée invalide : ' + JSON.stringify(plan.duree), 'mets un nombre de secondes supérieur à 0, ex. 4');
    } else total += plan.duree;
    for (const cle of Object.keys(plan)) {
      if (!['duree', 'camera', 'effet', 'parametres', 'texteHaut', 'texteBas'].includes(cle)) alerte(ou, 'champ ignoré « ' + cle + ' »', 'champs d\'un plan : duree, camera, effet, parametres, texteHaut, texteBas');
    }
    for (const cle of ['texteHaut', 'texteBas']) if (plan[cle] != null && typeof plan[cle] !== 'string') erreur(ou, cle + ' n\'est pas un texte', 'mets une chaîne entre guillemets');
    if (theme && !Object.hasOwn(theme.cameras, plan.camera)) erreur(ou, 'caméra inconnue : ' + JSON.stringify(plan.camera), 'caméras de ' + theme.id + ' : ' + Object.keys(theme.cameras).join(', '));

    const id = plan.effet;
    const effet = id && Object.hasOwn(effets, id) ? effets[id] : null;
    if (id && !effet) erreur(ou, 'effet inconnu : ' + JSON.stringify(id), theme ? 'effets de ' + theme.id + ' : ' + theme.effets.join(', ') : 'voir « catalogue »');
    if (effet) {
      if (theme && !theme.effets.includes(id)) erreur(ou, 'effet « ' + id + ' » incompatible avec le décor ' + theme.id, 'effets de ' + theme.id + ' : ' + theme.effets.join(', '));
      if (id in premiers) erreur(ou, 'effet « ' + id + ' » déjà cité au plan ' + (premiers[id] + 1), 'retire "effet" de ce plan : l\'effet reste actif jusqu\'à la fin');
      else {
        premiers[id] = i;
        const conseil = theme && camerasConseillees(theme)[id];
        if (plan.duree > 0 && plan.duree < 3) alerte(ou, 'effet « ' + id + ' » transformé dans un plan de ' + plan.duree + ' s : on a à peine le temps de voir l\'après', 'mets au moins 3 s' + (conseil ? ' (caméra conseillée : ' + conseil + ')' : ''));
      }
    }
    if (plan.parametres != null) {
      if (!objet(plan.parametres)) erreur(ou, 'parametres n\'est pas un objet', 'ex. "parametres": { "largeur": 22 }');
      else if (!id) erreur(ou, 'parametres sans effet : ils sont ignorés', 'ajoute "effet" ou retire "parametres"');
      else if (effet) {
        for (const [cle, valeur] of Object.entries(plan.parametres)) {
          const r = effet.parametres.find((p) => p.id === cle);
          if (!r) erreur(ou, 'réglage inconnu « ' + cle + ' » pour l\'effet ' + id, 'réglages : ' + (effet.parametres.map((p) => p.id + ' (' + p.min + ' à ' + p.max + ')').join(', ') || 'aucun'));
          else if (!Number.isFinite(valeur) || valeur < r.min || valeur > r.max) erreur(ou, 'réglage « ' + cle + ' » = ' + JSON.stringify(valeur) + ' hors bornes', 'mets un nombre de ' + r.min + ' à ' + r.max + ' (défaut ' + r.defaut + ')');
        }
      }
    }
    const caracteres = [plan.texteHaut, plan.texteBas].filter((s) => typeof s === 'string').join(' ').length;
    const lecture = Math.round(caracteres / 20 * 10) / 10;   // 20 caractères par seconde au plus
    if (caracteres && plan.duree > 0 && plan.duree - 0.3 < lecture) alerte(ou, 'temps de lecture trop court : ' + caracteres + ' caractères en ' + plan.duree + ' s', 'allonge le plan à ' + Math.ceil((lecture + 0.3) * 2) / 2 + ' s ou raccourcis le texte');
  });

  if (dureesBonnes) {
    const s = Math.round(total * 100) / 100;
    if (s > 600) erreur('plans', 'la vidéo dure ' + s + ' s (600 s au maximum)', 'raccourcis les plans');
    else if (s < 15 || s > 60) alerte('plans', 'durée totale de ' + s + ' s, hors de 15 à 60 s', s < 15 ? 'ajoute des plans ou allonge-les' : 'retire des plans ou raccourcis-les');
  }
  const premier = projet.plans[0];
  if (objet(premier) && !String(premier.texteHaut ?? '').trim() && !String(premier.texteBas ?? '').trim()) alerte('plan 1', 'la vidéo commence sans texte', 'ajoute un "texteHaut" qui accroche');

  if (projet.audio != null && !objet(projet.audio)) erreur('audio', 'audio n\'est pas un objet', 'ex. "audio": { "voix": null, "musique": null }');
  for (const type of ['voix', 'musique']) {
    const volume = projet.audio?.volumes?.[type];
    if (volume != null && !(Number.isFinite(volume) && volume >= 0 && volume <= 1)) erreur('audio.volumes.' + type, 'volume hors de 0 à 1', 'mets un nombre de 0 à 1');
    const son = projet.audio?.[type];
    if (son == null) continue;
    if (typeof son !== 'string' || !/^audio\/(voix|musique)(-\d+(-[0-9a-f]+)?)?\.(webm|ogg|opus|wav|mp3|m4a)$/.test(son)) {
      erreur('audio.' + type, 'chemin de son refusé : ' + JSON.stringify(son), 'copie le fichier dans le dossier du projet sous audio/' + type + '.mp3 (ou .wav, .ogg, .m4a, .opus, .webm) et cite ce chemin, ou mets null');
    } else if (dossier && !existsSync(join(dossier, son))) {
      erreur('audio.' + type, 'son introuvable : ' + join(dossier, son), 'copie le fichier à cet endroit ou mets null');
    }
  }

  // Dernier filet : les mêmes refus que le serveur à l'enregistrement.
  if (!erreurs.length) {
    try { verifierContenu({ nom: enveloppe ? nom : 'exemple', projet }); } catch (e) { erreur('projet', e.message, 'voir FORMATS.md §4 et §9'); }
  }
  return fin();
}
