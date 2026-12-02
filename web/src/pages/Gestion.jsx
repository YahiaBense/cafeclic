import { useEffect, useState } from 'react';
import { api, euros, heure } from '../api.js';

const PRODUIT_VIDE = { nom: '', prix: '', categorie: 'PLAT', vegetarien: false, allergenes: '', stock: 0 };

export default function Gestion() {
  const [produits, setProduits] = useState([]);
  const [stocks, setStocks] = useState({});
  const [prix, setPrix] = useState({});
  const [creneaux, setCreneaux] = useState([]);
  const [stats, setStats] = useState(null);
  const [nouveau, setNouveau] = useState(PRODUIT_VIDE);
  const [nouveauCreneau, setNouveauCreneau] = useState({ heure: '12:00', capaciteMax: 15 });
  const [message, setMessage] = useState('');

  const chargerProduits = () => api('/produits?tous=true').then((liste) => {
    setProduits(liste);
    setStocks(Object.fromEntries(liste.map((p) => [p.id, p.stock])));
    setPrix(Object.fromEntries(liste.map((p) => [p.id, p.prix])));
  });
  const chargerCreneaux = () => api('/creneaux').then(setCreneaux);
  const chargerStats = () => api('/statistiques').then(setStats);

  useEffect(() => {
    Promise.all([chargerProduits(), chargerCreneaux(), chargerStats()]).catch((e) => setMessage(e.message));
  }, []);

  const executer = async (action, succes) => {
    setMessage('');
    try {
      await action();
      if (succes) setMessage(succes);
    } catch (e) {
      setMessage(e.message);
    }
  };

  const enregistrer = () => executer(async () => {
    for (const p of produits) {
      if (Number(prix[p.id]) !== p.prix) {
        await api(`/produits/${p.id}`, { method: 'PATCH', body: { prix: Number(prix[p.id]) } });
      }
      if (Number(stocks[p.id]) !== p.stock) {
        await api(`/produits/${p.id}/stock`, { method: 'PATCH', body: { quantite: Number(stocks[p.id]) } });
      }
    }
    await chargerProduits();
  }, 'Prix et stocks enregistrés');

  const basculerActif = (p) => executer(async () => {
    await api(`/produits/${p.id}`, { method: 'PATCH', body: { actif: !p.actif } });
    await chargerProduits();
  });

  const creerProduit = (e) => {
    e.preventDefault();
    executer(async () => {
      await api('/produits', {
        method: 'POST',
        body: { ...nouveau, prix: Number(nouveau.prix), stock: Number(nouveau.stock),
          allergenes: nouveau.allergenes.split(',').map((a) => a.trim()).filter(Boolean) },
      });
      setNouveau(PRODUIT_VIDE);
      await chargerProduits();
    }, 'Produit ajouté');
  };

  const creerCreneau = (e) => {
    e.preventDefault();
    executer(async () => {
      const [h, m] = nouveauCreneau.heure.split(':').map(Number);
      const debut = new Date();
      debut.setHours(h, m, 0, 0);
      await api('/creneaux', { method: 'POST', body: { debut: debut.toISOString(), capaciteMax: Number(nouveauCreneau.capaciteMax) } });
      await chargerCreneaux();
    }, 'Créneau ajouté');
  };

  const changerCapacite = (c, capaciteMax) => executer(async () => {
    await api(`/creneaux/${c.id}`, { method: 'PATCH', body: { capaciteMax } });
    await chargerCreneaux();
  });

  return (
    <section>
      <h1>Gestion</h1>
      {message && <p className="info" role="status">{message}</p>}

      {stats && (
        <div className="carte-blanche">
          <h2>Ventes du {stats.du} au {stats.au}</h2>
          <div className="chiffres">
            <div><strong>{euros(stats.chiffreAffaires)}</strong><span>chiffre d'affaires</span></div>
            <div><strong>{stats.nbCommandes}</strong><span>commandes</span></div>
            <div><strong>{stats.annulations}</strong><span>annulations</span></div>
          </div>
          <p>Par type de client : {stats.parTypeClient.map((t) => `${t.typeClient === 'ETUDIANT' ? 'étudiants' : 'personnel'} ${t.nbCommandes}`).join(' · ') || '—'}</p>
          <p>Les plus vendus : {stats.topProduits.map((t) => `${t.libelle} (${t.quantite})`).join(', ') || '—'}</p>
        </div>
      )}

      <div className="carte-blanche">
        <h2>Produits, prix et stocks</h2>
        <table className="tableau">
          <thead><tr><th>Produit</th><th>Prix</th><th>Stock</th><th>Carte</th></tr></thead>
          <tbody>
            {produits.map((p) => (
              <tr key={p.id} className={p.stock === 0 ? 'rupture' : ''}>
                <td>{p.nom}</td>
                <td><input type="number" min="0" step="0.10" className="petit" aria-label={`Prix de ${p.nom}`} value={prix[p.id] ?? 0}
                  onChange={(e) => setPrix({ ...prix, [p.id]: e.target.value })} /> €</td>
                <td><input type="number" min="0" className="petit" aria-label={`Stock de ${p.nom}`} value={stocks[p.id] ?? 0}
                  onChange={(e) => setStocks({ ...stocks, [p.id]: e.target.value })} /></td>
                <td><button onClick={() => basculerActif(p)}>{p.actif ? 'Retirer' : 'Remettre'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="principal" onClick={enregistrer}>Enregistrer les prix et les stocks</button>

        <form className="formulaire en-ligne" onSubmit={creerProduit}>
          <h3>Nouveau produit</h3>
          <input placeholder="Nom" value={nouveau.nom} onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })} required />
          <input placeholder="Prix" type="number" step="0.01" min="0" value={nouveau.prix} onChange={(e) => setNouveau({ ...nouveau, prix: e.target.value })} required />
          <select value={nouveau.categorie} onChange={(e) => setNouveau({ ...nouveau, categorie: e.target.value })}>
            <option value="PLAT">Plat</option><option value="BOISSON">Boisson</option><option value="DESSERT">Dessert</option>
          </select>
          <input placeholder="Allergènes (gluten, lait…)" value={nouveau.allergenes} onChange={(e) => setNouveau({ ...nouveau, allergenes: e.target.value })} />
          <input placeholder="Stock" type="number" min="0" value={nouveau.stock} onChange={(e) => setNouveau({ ...nouveau, stock: e.target.value })} />
          <label className="case"><input type="checkbox" checked={nouveau.vegetarien} onChange={(e) => setNouveau({ ...nouveau, vegetarien: e.target.checked })} />Végétarien</label>
          <button>Ajouter</button>
        </form>
      </div>

      <div className="carte-blanche">
        <h2>Créneaux du jour</h2>
        <table className="tableau">
          <thead><tr><th>Heure</th><th>Places restantes</th><th>Capacité</th></tr></thead>
          <tbody>
            {creneaux.map((c) => (
              <tr key={c.id}>
                <td>{heure(c.debut)}</td>
                <td>{c.placesRestantes}</td>
                <td><input type="number" min="1" className="petit" defaultValue={c.capaciteMax}
                  onBlur={(e) => Number(e.target.value) !== c.capaciteMax && changerCapacite(c, Number(e.target.value))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <form className="formulaire en-ligne" onSubmit={creerCreneau}>
          <input type="time" value={nouveauCreneau.heure} onChange={(e) => setNouveauCreneau({ ...nouveauCreneau, heure: e.target.value })} />
          <input type="number" min="1" className="petit" value={nouveauCreneau.capaciteMax} onChange={(e) => setNouveauCreneau({ ...nouveauCreneau, capaciteMax: e.target.value })} />
          <button>Ajouter un créneau</button>
        </form>
      </div>
    </section>
  );
}
