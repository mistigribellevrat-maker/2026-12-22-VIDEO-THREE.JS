// Préréglages de qualité. « texture » = côté des textures calculées au chargement.
export const QUALITES = {
  leger:  { id: 'leger',  nom: 'Léger',  largeur: 540,  hauteur: 960,  texture: 512,  ombre: 1024, anisotropie: 2, antialias: true },
  normal: { id: 'normal', nom: 'Normal', largeur: 720,  hauteur: 1280, texture: 1024, ombre: 2048, anisotropie: 4, antialias: true },
  export: { id: 'export', nom: 'Export', largeur: 1080, hauteur: 1920, texture: 2048, ombre: 4096, anisotropie: 8, antialias: true },
  // la moyenne de « prises » images à chaque image (cinema.js) : pour une vraie carte graphique
  cinema: { id: 'cinema', nom: 'Cinéma', largeur: 1080, hauteur: 1920, texture: 4096, ombre: 8192, anisotropie: 16, antialias: false, prises: 64 },
};

/** Qualité de la vidéo exportée : « auto » prend « cinéma » sur une carte graphique dédiée, « export » ailleurs. */
export function qualiteVideo(demande = 'auto') {
  if (demande === 'export') return demande;
  const gl = document.createElement('canvas').getContext('webgl2');
  const infos = gl?.getExtension('WEBGL_debug_renderer_info');
  const carte = String(infos ? gl.getParameter(infos.UNMASKED_RENDERER_WEBGL) : '');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (/SwiftShader|Basic Render|llvmpipe/i.test(carte)) return 'export';   // sans carte graphique, « cinéma » n'en finirait pas
  return demande === 'cinema' || /NVIDIA|Radeon (RX|Pro)/i.test(carte) ? 'cinema' : 'export';
}
