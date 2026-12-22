// Un seul navigateur sans fenêtre par commande. La page vient du disque (aucun port ouvert).
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { DOSSIER_APP, DOSSIER_OUTILS, chercherNavigateur } from '../serveur/commun.mjs';
import { arreterArbre } from '../serveur/export.mjs';

const ORIGINE = 'http://atelier.local';
const ICI = fileURLToPath(new URL('./', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const MANQUE = 'Les outils de rendu ne sont pas installés. Lance : node serveur/installer.mjs (depuis le dossier de l\'atelier, avec internet).';

async function chargerPuppeteer() {
  const dossier = join(DOSSIER_OUTILS, 'node_modules', 'puppeteer-core');
  try {
    const fiche = JSON.parse(await readFile(join(dossier, 'package.json'), 'utf8'));
    const racine = fiche.exports?.['.'] ?? {};
    const entree = racine.import?.default ?? racine.import ?? racine.default ?? fiche.module ?? fiche.main;
    const module = await import(pathToFileURL(join(dossier, entree)).href);
    return module.default ?? module;
  } catch { throw new Error(MANQUE); }
}

async function repondre(requete) {
  const url = new URL(requete.url());
  if (url.protocol === 'data:' || url.protocol === 'blob:') return requete.continue();
  if (url.origin !== ORIGINE) return requete.abort();
  const chemin = decodeURIComponent(url.pathname);
  if (chemin === '/__outil/vide.html') return requete.respond({ status: 200, contentType: TYPES['.html'], body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">' });
  if (chemin === '/favicon.ico') return requete.respond({ status: 204 });
  const base = resolve(chemin === '/__outil/page.js' ? ICI : DOSSIER_APP);
  const fichier = resolve(join(base, chemin === '/__outil/page.js' ? 'page.js' : chemin));
  if (!fichier.startsWith(base + sep)) return requete.respond({ status: 403 });
  try {
    await requete.respond({ status: 200, contentType: TYPES[extname(fichier).toLowerCase()] ?? 'application/octet-stream', body: await readFile(fichier) });
  } catch {
    await requete.respond({ status: 404, contentType: 'text/plain', body: 'introuvable' });
  }
}

/**
 * Ouvre le navigateur, appelle « travail({ page, carte, messages, ouvrir })», puis le referme toujours.
 */
// Profil jetable fourni par nous : puppeteer ferme alors proprement, sans message de taskkill.
export async function avecNavigateur(travail) {
  const executable = chercherNavigateur();
  if (!executable) throw new Error(MANQUE);
  const puppeteer = await chargerPuppeteer();
  const commun = ['--hide-scrollbars', '--mute-audio', '--no-first-run'];
  const modes = [['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'], ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']];
  const profil = await mkdtemp(join(tmpdir(), 'atelier3d-'));
  let navigateur = null, page = null, carte = null;
  const fermer = async () => {
    const n = navigateur;
    navigateur = null;
    if (!n) return;
    const processus = n.process();
    // Nous arrêtons nous-mêmes notre processus, puis attendons sa fin : la fermeture de puppeteer
    // n'a alors plus rien à tuer (sinon taskkill écrit un message parasite dans la sortie).
    const fini = processus.exitCode !== null ? null : new Promise((ok) => processus.once('exit', ok));
    arreterArbre(processus);
    await fini;
    let minuteur;
    const limite = new Promise((ok) => { minuteur = setTimeout(ok, 5000); });
    await Promise.race([n.close().catch(() => {}), limite]);
    clearTimeout(minuteur);
  };
  const interrompre = () => { arreterArbre(navigateur?.process()); process.exit(1); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, interrompre);
  try {
    let echec = null;
    for (const [i, options] of modes.entries()) {
      try {
        navigateur = await puppeteer.launch({ executablePath: executable, headless: 'shell', args: [...commun, ...options], userDataDir: profil, protocolTimeout: 900000, defaultViewport: { width: 1080, height: 1920 } });
        page = await navigateur.newPage();
        const nom = await page.evaluate(() => {
          const gl = document.createElement('canvas').getContext('webgl2');
          if (!gl) return null;
          const e = gl.getExtension('WEBGL_debug_renderer_info');
          return gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        });
        if (nom) { carte = (i ? 'logiciel : ' : '') + nom; break; }
        echec = new Error('pas de WebGL');
      } catch (erreur) { echec = erreur; }
      await fermer();
    }
    if (!carte) throw new Error('Le navigateur de rendu ne démarre pas (' + echec?.message + '). Relance : node serveur/installer.mjs');

    const messages = [];
    page.on('console', (m) => {
      const type = m.type() === 'warn' ? 'warning' : m.type();
      // Message du pilote provoqué par nos relectures d'image, pas par l'atelier.
      if ((type === 'error' || type === 'warning') && !/GPU stall due to ReadPixels|willReadFrequently|KHR_parallel_shader_compile|^Failed to load resource/.test(m.text())) {
        messages.push({ type, texte: m.text().replace(/\s+/g, ' ').slice(0, 300) });
      }
    });
    page.on('pageerror', (e) => messages.push({ type: 'error', texte: String(e.message ?? e).slice(0, 300) }));
    await page.setRequestInterception(true);
    page.on('request', (r) => { repondre(r).catch(() => {}); });
    page.on('response', (r) => { if (r.status() >= 400) messages.push({ type: 'error', texte: r.status() + ' ' + r.url() }); });
    const ouvrir = async (chemin = '/__outil/vide.html') => {
      await page.goto(ORIGINE + chemin, { waitUntil: 'load', timeout: 120000 });
    };
    return await travail({ page, carte, messages, ouvrir });
  } finally {
    await fermer();
    await rm(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
    for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.off(s, interrompre);
  }
}

// Appelle une fonction de outils/page.js dans la page.
export const dansPage = (page, fonction, argument) => page.evaluate(async (f, a) => {
  const module = await import('/__outil/page.js');
  return module[f](a);
}, fonction, argument);
