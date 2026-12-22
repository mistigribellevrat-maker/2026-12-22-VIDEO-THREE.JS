// Liste des effets : ceux écrits à la main ici, puis un effet automatique par matière (app/matieres/).
// Ajouter un effet = un fichier ici + une ligne dans cette liste. Ajouter une matière suffit à créer le sien.
import bois from './bois.js';
import pierre from './pierre.js';
import metal from './metal.js';
import eau from './eau.js';
import lueur from './lueur.js';
import ombres from './ombres.js';
import ciel from './ciel.js';
import brouillard from './brouillard.js';
import terrain from './terrain.js';
import mouille from './mouille.js';
import { effetDeMatiere, matieres } from '../moteur/matieres.js';

const ecrits = [terrain, mouille, bois, pierre, metal, eau, lueur, ombres, ciel, brouillard];
// « effet » sur une matière = elle est déjà montrée par cet effet écrit à la main.
const automatiques = Object.values(matieres).filter((m) => !m.effet).map(effetDeMatiere);

export const effets = Object.fromEntries([...ecrits, ...automatiques].map((e) => [e.id, e]));
