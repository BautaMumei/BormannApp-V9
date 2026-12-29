// Liaison avec Supabase. Seules les fonctions bormann_* sont appelées, jamais les tables.
let client = null;
async function ouvrir({ url, cle }) {
  if (client?.url === url && client?.cle === cle) return client.api;
  const { createClient } = await import('@supabase/supabase-js');
  const api = createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  client = { url, cle, api };
  return api;
}
async function appel(conf, nom, args = {}) {
  const api = await ouvrir(conf);
  const { data, error } = await api.rpc(`bormann_${nom}`, args);
  if (error) {
    const e = new Error(error.message || 'réseau');
    if (error.code === 'P0401' || /session_expiree/.test(error.message)) e.session = true;
    if (error.code === 'PGRST202') e.schema = true;
    throw e;
  }
  return data;
}
export const etatBase = (conf) => appel(conf, 'etat');
export const creerEquipe = (conf, code, poste) => appel(conf, 'creer_equipe', { code, poste });
export const entrer = (conf, code, poste) => appel(conf, 'entrer', { code, poste });
export const sortir = (conf, jeton) => appel(conf, 'sortir', { jeton });
export const changerCode = (conf, jeton, ancien, nouveau) => appel(conf, 'changer_code', { jeton, ancien, nouveau });
export const ouvrirGestion = (conf, jeton, code) => appel(conf, 'ouvrir_gestion', { jeton, code });
export const fermerGestion = (conf, jeton) => appel(conf, 'fermer_gestion', { jeton });
export const changerGestion = (conf, jeton, ancien, nouveau) => appel(conf, 'changer_gestion', { jeton, ancien, nouveau });
export const emettre = (conf, jeton, facture) => appel(conf, 'emettre', { jeton, facture });
export const inviter = (conf, jeton, evenement, jours) => appel(conf, 'inviter', { jeton, evenement, jours });
export const clientLire = (conf, cle) => appel(conf, 'client_lire', { cle });
export const clientEcrire = (conf, cle, plan, note) => appel(conf, 'client_ecrire', { cle, plan, note });
export const lireJournal = (conf, jeton) => appel(conf, 'journal', { jeton, combien: 200 });

export function creerDistant(conf, jeton, surSignal) {
  let canal = null, nom = null;
  const ecouter = async (n) => {
    if (n === nom) return;
    nom = n;
    const api = await ouvrir(conf);
    if (canal) api.removeChannel(canal);
    // Le signal ne contient aucune donnée : il dit seulement « relisez »
    canal = api.channel(`bormann-${n}`, { config: { broadcast: { self: false } } }).on('broadcast', { event: 'change' }, surSignal).subscribe();
  };
  return {
    ecrire: (lot) => appel(conf, 'ecrire', { jeton, lot }),
    lire: async (depuis) => { const r = await appel(conf, 'lire', { jeton, depuis }); ecouter(r.canal).catch(() => {}); return r; },
    signaler: () => { if (canal?.state === 'joined') canal.send({ type: 'broadcast', event: 'change', payload: {} }); },
    fermer: () => { if (canal && client) client.api.removeChannel(canal); },
  };
}

// Refuse une clé secrète collée par erreur : elle donnerait tous les droits à qui ouvre le site
export function verifierConf(url, cle) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/localhost:\d+$/.test(url)) return 'L’adresse doit ressembler à https://xxxx.supabase.co';
  if (/^sb_secret_/.test(cle)) return 'C’est une clé secrète : ne l’utilisez jamais ici. Prenez la clé « publishable ».';
  if (/^eyJ/.test(cle)) { try { if (JSON.parse(atob(cle.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role !== 'anon') return 'Cette clé n’est pas la clé publique « anon ».'; } catch { return 'Clé illisible.'; } } else if (!/^sb_publishable_/.test(cle)) return 'La clé publique commence par sb_publishable_ ou eyJ.';
  return null;
}
