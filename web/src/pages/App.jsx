import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { getSession, setSession } from './api.js';
import Connexion from './pages/Connexion.jsx';
import Carte from './pages/Carte.jsx';
import Panier from './pages/Panier.jsx';
import MesCommandes from './pages/MesCommandes.jsx';
import Comptoir from './pages/Comptoir.jsx';
import Gestion from './pages/Gestion.jsx';

const peut = (session, role) => {
  if (!session) return false;
  const r = session.utilisateur.role;
  return r === role || (role === 'EMPLOYE' && r === 'GERANT');
};

export default function App() {
  const [session, majSession] = useState(getSession());
  const [panier, setPanier] = useState([]);
  const naviguer = useNavigate();

  useEffect(() => {
    const synchroniser = () => {
      const s = getSession();
      majSession(s);
      if (!s) {
        setPanier([]);
        naviguer('/connexion');
      }
    };
    window.addEventListener('storage', synchroniser);
    window.addEventListener('session-expiree', synchroniser);
    return () => {
      window.removeEventListener('storage', synchroniser);
      window.removeEventListener('session-expiree', synchroniser);
    };
  }, [naviguer]);

  const connecter = (s) => {
    setSession(s);
    majSession(s);
    const role = s.utilisateur.role;
    naviguer(role === 'CLIENT' ? '/' : role === 'GERANT' ? '/gestion' : '/comptoir');
  };
  const deconnecter = () => {
    setSession(null);
    majSession(null);
    setPanier([]);
    naviguer('/connexion');
  };

  const nbArticles = panier.reduce((n, l) => n + l.quantite, 0);
  const proteger = (role, element) => (peut(session, role) ? element : <Navigate to="/connexion" replace />);

  return (
    <div className="app">
      <header className="entete">
        <NavLink to="/" className="logo">CaféClic</NavLink>
        <nav>
          {peut(session, 'CLIENT') && (
            <>
              <NavLink to="/">Carte</NavLink>
              <NavLink to="/panier">Panier{nbArticles > 0 && <span className="pastille">{nbArticles}</span>}</NavLink>
              <NavLink to="/commandes">Mes commandes</NavLink>
            </>
          )}
          {peut(session, 'EMPLOYE') && <NavLink to="/comptoir">Comptoir</NavLink>}
          {peut(session, 'GERANT') && <NavLink to="/gestion">Gestion</NavLink>}
          {session ? (
            <button className="lien" onClick={deconnecter}>Déconnexion</button>
          ) : (
            <NavLink to="/connexion">Connexion</NavLink>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/connexion" element={<Connexion onConnexion={connecter} />} />
          <Route path="/" element={<Carte panier={panier} setPanier={setPanier} connecte={peut(session, 'CLIENT')} />} />
          <Route path="/panier" element={proteger('CLIENT', <Panier panier={panier} setPanier={setPanier} />)} />
          <Route path="/commandes" element={proteger('CLIENT', <MesCommandes />)} />
          <Route path="/comptoir" element={proteger('EMPLOYE', <Comptoir />)} />
          <Route path="/gestion" element={proteger('GERANT', <Gestion />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
