import { useEffect, useState } from 'react';
import { api, heure, LIBELLES_STATUT } from '../api.js';

const COLONNES = [
  { statut: 'PAYEE', action: 'Commencer', suivant: 'EN_PREPARATION' },
  { statut: 'EN_PREPARATION', action: 'Prête', suivant: 'PRETE' },
  { statut: 'PRETE', action: null },
];

export default function Comptoir() {
  const [commandes, setCommandes] = useState([]);
  const [jeton, setJeton] = useState('');
  const [retrait, setRetrait] = useState(null);
  const [message, setMessage] = useState('');

  const charger = () => api('/commandes').then(setCommandes).catch((e) => setMessage(e.message));
  useEffect(() => {
    charger();
    const minuteur = setInterval(charger, 10000);
    return () => clearInterval(minuteur);
  }, []);

  const avancer = async (c, statut) => {
    try {
      await api(`/commandes/${c.id}/statut`, { method: 'PATCH', body: { statut } });
      charger();
    } catch (e) {
      setMessage(e.message);
    }
  };

  const validerRetrait = async (e) => {
    e.preventDefault();
    setRetrait(null);
    setMessage('');
    try {
      const c = await api('/commandes/retrait', { method: 'POST', body: { jeton } });
      setRetrait(c);
      setJeton('');
      charger();
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <section>
      <h1>Comptoir</h1>
      <form className="carte-blanche retrait" onSubmit={validerRetrait}>
        <label>Scanner ou saisir le QR code du client
          <input value={jeton} onChange={(e) => setJeton(e.target.value)} autoFocus placeholder="code de retrait" />
        </label>
        <button className="principal" disabled={!jeton}>Valider le retrait</button>
      </form>
      {message && <p className="erreur" role="alert">{message}</p>}
      {retrait && (
        <div className="info" role="status">
          <strong>{retrait.numero} remise à {retrait.client?.nom}</strong>
          <ul>{retrait.lignes.map((l) => <li key={l.id}>{l.quantite} × {l.libelle}</li>)}</ul>
        </div>
      )}

      <div className="colonnes">
        {COLONNES.map((col) => {
          const liste = commandes.filter((c) => c.statut === col.statut);
          return (
            <div key={col.statut} className="colonne">
              <h2>{LIBELLES_STATUT[col.statut]} ({liste.length})</h2>
              {liste.map((c) => (
                <article key={c.id} className="commande">
                  <header><strong>{c.numero}</strong><span>{heure(c.creneau.debut)}</span></header>
                  <p className="discret">{c.client?.nom}</p>
                  <ul>{c.lignes.map((l) => <li key={l.id}>{l.quantite} × {l.libelle}</li>)}</ul>
                  {col.action && <button onClick={() => avancer(c, col.suivant)}>{col.action}</button>}
                </article>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
