import { useState } from 'react';
import { api } from '../api.js';

const FORMULAIRE_VIDE = { nom: '', email: '', motDePasse: '', typeClient: 'ETUDIANT' };

export default function Connexion({ onConnexion }) {
  const [mode, setMode] = useState('connexion');
  const [form, setForm] = useState(FORMULAIRE_VIDE);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const inscription = mode === 'inscription';
  const changer = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const envoyer = async (e) => {
    e.preventDefault();
    setErreur('');
    if (inscription && !form.email.trim().toLowerCase().endsWith('@esgi.fr')) {
      setErreur("Utilisez votre adresse de l'école (@esgi.fr)");
      return;
    }
    setEnvoi(true);
    try {
      const session = await api(`/auth/${mode}`, { method: 'POST', body: form });
      onConnexion(session);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const basculer = () => {
    setMode(inscription ? 'connexion' : 'inscription');
    setErreur('');
  };

  return (
    <section className="carte-blanche etroit">
      <h1>{inscription ? 'Créer un compte' : 'Connexion'}</h1>
      <form onSubmit={envoyer} className="formulaire">
        {inscription && (
          <label>Nom
            <input name="nom" value={form.nom} onChange={changer} required autoComplete="name" />
          </label>
        )}
        <label>Adresse de l'école
          <input name="email" type="email" value={form.email} onChange={changer} required autoComplete="email"
            placeholder="ex : sananes@esgi.fr" />
        </label>
        <label>Mot de passe
          <input name="motDePasse" type="password" value={form.motDePasse} onChange={changer} required minLength={8}
            autoComplete={inscription ? 'new-password' : 'current-password'} />
        </label>
        {inscription && (
          <label>Je suis
            <select name="typeClient" value={form.typeClient} onChange={changer}>
              <option value="ETUDIANT">Étudiant</option>
              <option value="PERSONNEL">Membre du personnel</option>
            </select>
          </label>
        )}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="principal" disabled={envoi}>{inscription ? 'Créer mon compte' : 'Se connecter'}</button>
      </form>
      <button className="lien" onClick={basculer}>
        {inscription ? 'Déjà un compte ? Connectez-vous' : 'Pas encore de compte ? Inscrivez-vous'}
      </button>
    </section>
  );
}
