import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, euros } from '../api.js';

const CATEGORIES = { PLAT: 'Plats', BOISSON: 'Boissons', DESSERT: 'Desserts' };
const ALLERGENES = ['gluten', 'lait', 'oeuf'];

export default function Carte({ panier, setPanier, connecte }) {
  const [produits, setProduits] = useState([]);
  const [formules, setFormules] = useState([]);
  const [filtres, setFiltres] = useState({ vegetarien: false, sansAllergene: '', prixMax: '' });
  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (filtres.vegetarien) params.set('vegetarien', 'true');
    if (filtres.sansAllergene) params.set('sansAllergene', filtres.sansAllergene);
    if (filtres.prixMax) params.set('prixMax', filtres.prixMax);
    api(`/produits?${params}`).then(setProduits).catch((e) => setMessage(e.message));
  }, [filtres]);

  useEffect(() => {
    api('/formules').then(setFormules).catch(() => {});
  }, []);

  const ajouter = (ligne) => {
    setPanier((p) => {
      const existante = p.find((l) => l.cle === ligne.cle);
      if (existante) return p.map((l) => (l.cle === ligne.cle ? { ...l, quantite: l.quantite + 1 } : l));
      return [...p, { ...ligne, quantite: 1 }];
    });
    setMessage(`${ligne.libelle} ajouté au panier`);
  };

  const ajouterProduit = async (p) => {
    try {
      const frais = await api(`/produits/${p.id}`);
      const dejaDansPanier = panier.find((l) => l.cle === `p${p.id}`)?.quantite || 0;
      if (!frais.disponible || frais.stock <= dejaDansPanier) {
        setMessage(`${p.nom} n'est plus disponible`);
        setProduits((liste) => liste.map((x) => (x.id === p.id ? frais : x)));
        return;
      }
      ajouter({ cle: `p${p.id}`, produitId: p.id, libelle: p.nom, prix: p.prix });
    } catch (e) {
      setMessage(e.message);
    }
  };

  const ajouterFormule = (f) => ajouter({ cle: `f${f.id}`, formuleId: f.id, libelle: `Formule ${f.nom}`, prix: f.prix });

  return (
    <section>
      <h1>Carte du jour</h1>
      {!connecte && <p className="info"><Link to="/connexion">Connectez-vous</Link> pour commander.</p>}

      <div className="filtres" role="group" aria-label="Filtres">
        <label className="case">
          <input type="checkbox" checked={filtres.vegetarien} onChange={(e) => setFiltres({ ...filtres, vegetarien: e.target.checked })} />
          Végétarien
        </label>
        <label>Sans
          <select value={filtres.sansAllergene} onChange={(e) => setFiltres({ ...filtres, sansAllergene: e.target.value })}>
            <option value="">— allergène —</option>
            {ALLERGENES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label>Prix max
          <input type="number" min="0" step="0.5" value={filtres.prixMax} placeholder="€"
            onChange={(e) => setFiltres({ ...filtres, prixMax: e.target.value })} />
        </label>
      </div>

      {message && <p className="info" role="status">{message}</p>}

      <h2>Formules</h2>
      <div className="grille">
        {formules.filter((f) => !filtres.vegetarien || f.vegetarien).map((f) => (
          <article key={f.id} className={`produit ${f.disponible ? '' : 'indispo'}`}>
            <h3>Formule {f.nom}</h3>
            <p>{f.plat} + {f.boisson} + {f.dessert}</p>
            <p className="prix">{euros(f.prix)} {f.economie > 0 && <span className="economie">−{euros(f.economie)}</span>}</p>
            <button disabled={!connecte || !f.disponible} onClick={() => ajouterFormule(f)}>
              {f.disponible ? 'Ajouter' : 'Indisponible'}
            </button>
          </article>
        ))}
      </div>

      {Object.entries(CATEGORIES).map(([cat, titre]) => {
        const liste = produits.filter((p) => p.categorie === cat);
        if (!liste.length) return null;
        return (
          <div key={cat}>
            <h2>{titre}</h2>
            <div className="grille">
              {liste.map((p) => (
                <article key={p.id} className={`produit ${p.disponible ? '' : 'indispo'}`}>
                  <h3>{p.nom} {p.vegetarien && <span className="badge">végé</span>}</h3>
                  {p.description && <p>{p.description}</p>}
                  {p.allergenes.length > 0 && <p className="discret">Allergènes : {p.allergenes.join(', ')}</p>}
                  <p className="prix">{euros(p.prix)}</p>
                  <button disabled={!connecte || !p.disponible} onClick={() => ajouterProduit(p)}>
                    {p.disponible ? 'Ajouter' : 'Plus disponible'}
                  </button>
                </article>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
