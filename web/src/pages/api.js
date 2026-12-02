const BASE = import.meta.env.VITE_API_URL || '/api';

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem('cafeclic-session')) || null;
  } catch {
    return null;
  }
}

export function setSession(session) {
  if (session) localStorage.setItem('cafeclic-session', JSON.stringify(session));
  else localStorage.removeItem('cafeclic-session');
}

export async function api(chemin, { method = 'GET', body } = {}) {
  const session = getSession();
  const reponse = await fetch(`${BASE}${chemin}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.jeton}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (reponse.status === 204) return null;
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    if (reponse.status === 401 && session) {
      setSession(null);
      window.dispatchEvent(new Event('session-expiree'));
    }
    const erreur = new Error(donnees.erreur || `Erreur ${reponse.status}`);
    erreur.status = reponse.status;
    throw erreur;
  }
  return donnees;
}

export const euros = (n) => `${Number(n).toFixed(2).replace('.', ',')} €`;
export const heure = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const LIBELLES_STATUT = {
  EN_ATTENTE: 'En attente de paiement',
  PAYEE: 'Payée',
  EN_PREPARATION: 'En préparation',
  PRETE: 'Prête',
  RECUPEREE: 'Récupérée',
  ANNULEE: 'Annulée',
};
