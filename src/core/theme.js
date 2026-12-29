// Apparence : claire, sombre, ou comme l'appareil
import { prefs } from './local.js';

export const THEMES = { auto: 'Comme l’appareil', jour: 'Claire', nuit: 'Sombre' };
const sombre = matchMedia('(prefers-color-scheme: dark)');
export const themeChoisi = () => (THEMES[prefs.get('theme')] ? prefs.get('theme') : 'auto');
export function appliquer(t = themeChoisi()) {
  const nuit = t === 'nuit' || (t === 'auto' && sombre.matches);
  document.documentElement.dataset.theme = nuit ? 'nuit' : 'jour';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', nuit ? '#0b0b21' : '#eceef5');
}
export const choisirTheme = (t) => { prefs.set('theme', t); appliquer(t); };
sombre.addEventListener('change', () => appliquer());
