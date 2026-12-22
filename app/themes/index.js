// Liste des thèmes disponibles. Ajouter un thème = un dossier ici + une ligne dans cette liste.
import cabane from './cabane/theme.js';
import garage from './garage/theme.js';
import ile from './ile/theme.js';
import poursuite from './poursuite/theme.js';

export const themes = Object.fromEntries([cabane, garage, ile, poursuite].map((t) => [t.id, t]));
