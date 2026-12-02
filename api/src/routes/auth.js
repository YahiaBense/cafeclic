const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { creerJeton } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../utils');

const router = express.Router();

const DOMAINE_ECOLE = process.env.DOMAINE_ECOLE || '@esgi.fr';
const TYPES_CLIENT = ['ETUDIANT', 'PERSONNEL'];

const versPublic = (u) => ({ id: u.id, nom: u.nom, email: u.email, role: u.role, typeClient: u.type_client });

router.post('/inscription', asyncHandler(async (req, res) => {
  const nom = String(req.body.nom || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const motDePasse = String(req.body.motDePasse || '');
  const typeClient = req.body.typeClient;

  if (!nom) throw new HttpError(400, 'Le nom est obligatoire');
  if (!email.endsWith(DOMAINE_ECOLE)) throw new HttpError(400, `Utilisez votre adresse de l'école (${DOMAINE_ECOLE})`);
  if (!TYPES_CLIENT.includes(typeClient)) throw new HttpError(400, 'Indiquez si vous êtes étudiant ou membre du personnel');
  if (motDePasse.length < 8) throw new HttpError(400, 'Le mot de passe doit faire au moins 8 caractères');

  const existe = await db.query('SELECT 1 FROM utilisateur WHERE email = $1', [email]);
  if (existe.rowCount) throw new HttpError(409, 'Un compte existe déjà avec cette adresse');

  const hash = await bcrypt.hash(motDePasse, 10);
  const { rows } = await db.query(
    `INSERT INTO utilisateur (nom, email, mot_de_passe_hash, role, type_client)
     VALUES ($1, $2, $3, 'CLIENT', $4) RETURNING *`,
    [nom, email, hash, typeClient]
  );
  res.status(201).json({ jeton: creerJeton(rows[0]), utilisateur: versPublic(rows[0]) });
}));

router.post('/connexion', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const motDePasse = String(req.body.motDePasse || '');
  const { rows } = await db.query('SELECT * FROM utilisateur WHERE email = $1', [email]);
  const utilisateur = rows[0];
  if (!utilisateur || !(await bcrypt.compare(motDePasse, utilisateur.mot_de_passe_hash))) {
    throw new HttpError(401, 'Adresse ou mot de passe incorrect');
  }
  res.json({ jeton: creerJeton(utilisateur), utilisateur: versPublic(utilisateur) });
}));

module.exports = router;
module.exports.versPublic = versPublic;
