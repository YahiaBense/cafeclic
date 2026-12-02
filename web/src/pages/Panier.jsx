import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, euros, heure } from '../api.js';

export default function Panier({ panier, setPanier }) {
  const [creneaux, setCreneaux] = useState([]);
  const [creneauId, setCreneauId] = useState(null);
  const [simulerRefus, setSimulerRefus] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [confirmee, setConfirmee] = useState(null);

  const chargerCreneaux = () => api('/creneaux')
    .then((liste) => setCreneaux(liste.filter((c) => new Date(c.debut) > new Date())))
    .catch((e) => setErreur(e.message));
  useEffect(() => { chargerCreneaux(); }, []);

  const total = panier.reduce((s, l) => s + l.prix * l.quantite, 0);

  const changerQuantite = (cle, delta) =>
    setPanier((p) => p.map((l) => (l.cle === cle ? { ...l, quantite: l.quantite + delta } : l)).filter((l) => l.quantite > 0));

  const payer = async () => {
    setErreur('');
    setEnvoi(true);
    try {
      const lignes = panier.map((l) => (l.produitId ? { produitId: l.produitId, quantite: l.quantite } : { formuleId: l.formuleId, quantite: l.quantite }));
      const commande = await api('/commandes', { method: 'POST', body: { creneauId, lignes, simulerRefus } });
      setConfirmee(commande);
      setPanier([]);
    } catch (e) {
      setErreur(e.message);
      if (e.status === 409) { setCreneauId(null); chargerCreneaux(); }
    } finally {
      setEnvoi(false);
    }
  };

  if (confirmee) {
    return (
      <section className="carte-blanche etroit centre">
        <h1>Commande {confirmee.numero} payée</h1>
        <p>Retrait entre {heure(confirmee.creneau.debut)} et {heure(confirmee.creneau.fin)}.</p>
        <p>Vous recevrez une notification quand elle sera prête. Présentez ce QR code au comptoir :</p>
        <div className="qr"><QRCodeSVG value={confirmee.jetonRetrait} size={200} /></div>
        <p className="discret">Code : {confirmee.jetonRetrait}</p>
        <Link to="/commandes">Suivre ma commande</Link>
      </section>
    );
  }

  if (!panier.length) {
    return (
      <section className="carte-blanche etroit centre">
        <h1>Votre panier est vide</h1>
        <Link to="/">Voir la carte du jour</Link>
      </section>
    );
  }

  return (
    <section className="deux-colonnes">
      <div className="carte-blanche">
        <h1>Panier</h1>
        <table className="tableau">
          <tbody>
            {panier.map((l) => (
              <tr key={l.cle}>
                <td>{l.libelle}</td>
                <td className="quantite">
                  <button aria-label="Retirer un" onClick={() => changerQuantite(l.cle, -1)}>−</button>
                  {l.quantite}
                  <button aria-label="Ajouter un" onClick={() => changerQuantite(l.cle, 1)}>+</button>
                </td>
                <td className="droite">{euros(l.prix * l.quantite)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan="2">Total</td><td className="droite"><strong>{euros(total)}</strong></td></tr>
          </tfoot>
        </table>
      </div>

      <div className="carte-blanche">
        <h2>Créneau de retrait</h2>
        <div className="creneaux">
          {creneaux.length === 0 && <p className="discret">Plus aucun créneau aujourd'hui.</p>}
          {creneaux.map((c) => (
            <button key={c.id} disabled={!c.reservable}
              className={`creneau ${creneauId === c.id ? 'choisi' : ''}`}
              onClick={() => setCreneauId(c.id)}
              title={c.reservable ? `${c.placesRestantes} places` : 'Indisponible'}>
              {heure(c.debut)}
              <small>{c.reservable ? `${c.placesRestantes} pl.` : c.placesRestantes === 0 ? 'complet' : 'trop tôt'}</small>
            </button>
          ))}
        </div>
        <label className="case discret">
          <input type="checkbox" checked={simulerRefus} onChange={(e) => setSimulerRefus(e.target.checked)} />
          Démo : simuler un paiement refusé
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="principal" disabled={!creneauId || envoi} onClick={payer}>
          {envoi ? 'Paiement…' : `Payer ${euros(total)}`}
        </button>
      </div>
    </section>
  );
}
