// Toutes les matières. En ajouter une = un fichier ici + son nom dans cette liste (FORMATS.md §6).
import planches from './planches.js';
import boisMassif from './bois-massif.js';
import ecorce from './ecorce.js';
import brique from './brique.js';
import beton from './beton.js';
import paves from './paves.js';
import tuiles from './tuiles.js';
import marbre from './marbre.js';
import peinture from './peinture.js';
import roche from './roche.js';
import mousse from './mousse.js';
import neige from './neige.js';
import sable from './sable.js';
import glace from './glace.js';
import lave from './lave.js';
import panneaux from './panneaux.js';
import rouille from './rouille.js';
import herbe from './herbe.js';
import terre from './terre.js';
import bitume from './bitume.js';
import ecailles from './ecailles.js';
import tricot from './tricot.js';
import ecorcePin from './ecorce-pin.js';
import sousBois from './sous-bois.js';

export const matieres = Object.fromEntries([planches, boisMassif, ecorce, brique, beton, paves, tuiles, marbre, peinture, roche,
  mousse, neige, sable, glace, lave, panneaux, rouille, herbe, terre, bitume, ecailles, tricot, ecorcePin, sousBois].map((m) => [m.id, m]));
