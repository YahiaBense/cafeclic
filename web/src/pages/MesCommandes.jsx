import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api, euros, heure, LIBELLES_STATUT } from '../api.js';

const RAFRAICHISSEMENT_MS = 10000;

export default function MesCommandes() {
  const [commandes, setCommandes] = useState([]);
  const [message, setMessage] = useState('');
  const dejaPretes = useRef(new Set());
  const premierChargement = useRef(true);

  const charger = async () => {
    try {
      const liste = await api('/commandes/mes-commandes');
      for (const c of liste) {
        if (c.statut === 'PRETE' && !dejaPretes.current.has(c.id)) {
          if (!premierChargement.current) notifier(c);
          dejaPretes.current.add(c.id);
        }
      }
      premierChargement.current = false;
      setCommandes(liste);
    } catch (e) {
      setMessage(e.message);
    }
  };

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    charger();
    const minuteur = setInterval(charger, RAFRAICHISSEMENT_MS);
    return () => clearInterval(minuteur);
  }, []);

  const annuler = async (c) => {
    if (!window.confirm(`Annuler la commande ${c.numero} et être remboursé ?`)) return;
    try {
      const r = await api(`/commandes/${c.id}/annulation`, { method: 'POST' });
      setMessage(r.message);
      charger();
    } catch (e) {
      setMessage(e.message);
    }
  };

  return (
    <section>
      <h1>Mes commandes</h1>
      {message && <p className="info" role="status">{message}</p>}
      {commandes.length === 0 && <p className="discret">Aucune commande pour l'instant.</p>}
      <div className="liste">
        {commandes.map((c) => (
          <article key={c.id} className={`commande statut-${c.statut}`}>
            <header>
              <strong>{c.numero}</strong>
              <span className="etiquette">{LIBELLES_STATUT[c.statut]}</span>
            </header>
            <p>Retrait {new Date(c.creneau.debut).toLocaleDateString('fr-FR')} à {heure(c.creneau.debut)} · {euros(c.montantTotal)}</p>
            <ul>{c.lignes.map((l) => <li key={l.id}>{l.quantite} × {l.libelle}</li>)}</ul>
            {c.jetonRetrait && (
              <details open={c.statut === 'PRETE'}>
                <summary>QR code de retrait</summary>
                <div className="qr"><QRCodeSVG value={c.jetonRetrait} size={160} /></div>
                <p className="discret">Code : {c.jetonRetrait}</p>
              </details>
            )}
            {c.statut === 'PAYEE' && <button onClick={() => annuler(c)}>Annuler et me faire rembourser</button>}
          </article>
        ))}
      </div>
    </section>
  );
}

function notifier(c) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('CaféClic', { body: `Votre commande ${c.numero} est prête !` });
  }
}
