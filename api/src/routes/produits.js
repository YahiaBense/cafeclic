const express = require('express');
const db = require('../db');
const { authentifier, exigerRole } = require('../middleware/auth');
const { estDisponible } = require('../services/regles');
const { HttpError, asyncHandler, entierPositif } = require('../utils');

const router = express.Router();
const gerant = [authentifier, exigerRole('GERANT')];
const CATEGORIES = ['PLAT', 'BOISSON', 'DESSERT'];

const versPublic = (p) => ({
  id: p.id,
  nom: p.nom,
  description: p.description,
  prix: Number(p.prix),
  categorie: p.categorie,
  vegetarien: p.vegetarien,
  allergenes: p.allergenes,
  stock: p.stock,
  actif: p.actif,
  disponible: estDisponible(p),
});

const gerantSiTous = (req, res, next) => {
  if (req.query.tous !== 'true') return next();
  authentifier(req, res, () => exigerRole('GERANT')(req, res, next));
};

router.get('/', gerantSiTous, asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];
  if (req.query.tous !== 'true') conditions.push('actif = true');
  if (req.query.vegetarien === 'true') conditions.push('vegetarien = true');
  if (req.query.categorie && CATEGORIES.includes(req.query.categorie)) {
    params.push(req.query.categorie);
    conditions.push(`categorie = $${params.length}`);
  }
  if (req.query.prixMax) {
    params.push(Number(req.query.prixMax));
    conditions.push(`prix <= $${params.length}`);
  }
  if (req.query.sansAllergene) {
    params.push(String(req.query.sansAllergene).toLowerCase());
    conditions.push(`NOT ($${params.length} = ANY(allergenes))`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await db.query(`SELECT * FROM produit ${where} ORDER BY categorie, nom`, params);
  res.json(rows.map(versPublic));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM produit WHERE id = $1', [entierPositif(req.params.id, 'id')]);
  if (!rows.length) throw new HttpError(404, 'Produit introuvable');
  res.json(versPublic(rows[0]));
}));

function lireProduit(body, partiel = false) {
  const champs = {};
  if (!partiel || body.nom !== undefined) {
    champs.nom = String(body.nom || '').trim();
    if (!champs.nom) throw new HttpError(400, 'Le nom est obligatoire');
  }
  if (!partiel || body.prix !== undefined) {
    champs.prix = Number(body.prix);
    if (!(champs.prix >= 0)) throw new HttpError(400, 'Prix invalide');
  }
  if (!partiel || body.categorie !== undefined) {
    if (!CATEGORIES.includes(body.categorie)) throw new HttpError(400, 'Catégorie invalide');
    champs.categorie = body.categorie;
  }
  if (body.description !== undefined) champs.description = String(body.description);
  if (body.vegetarien !== undefined) champs.vegetarien = Boolean(body.vegetarien);
  if (body.allergenes !== undefined) champs.allergenes = [].concat(body.allergenes).map((a) => String(a).toLowerCase());
  if (body.actif !== undefined) champs.actif = Boolean(body.actif);
  if (body.stock !== undefined) {
    champs.stock = Number(body.stock);
    if (!Number.isInteger(champs.stock) || champs.stock < 0) throw new HttpError(400, 'Stock invalide');
  }
  return champs;
}

router.post('/', gerant, asyncHandler(async (req, res) => {
  const champs = lireProduit(req.body);
  const cles = Object.keys(champs);
  const { rows } = await db.query(
    `INSERT INTO produit (${cles.join(', ')}) VALUES (${cles.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(champs)
  );
  res.status(201).json(versPublic(rows[0]));
}));

router.patch('/:id', gerant, asyncHandler(async (req, res) => {
  const champs = lireProduit(req.body, true);
  const cles = Object.keys(champs);
  if (!cles.length) throw new HttpError(400, 'Aucun champ à modifier');
  const set = cles.map((c, i) => `${c} = $${i + 1}`).join(', ');
  const { rows } = await db.query(
    `UPDATE produit SET ${set} WHERE id = $${cles.length + 1} RETURNING *`,
    [...Object.values(champs), entierPositif(req.params.id, 'id')]
  );
  if (!rows.length) throw new HttpError(404, 'Produit introuvable');
  res.json(versPublic(rows[0]));
}));

router.patch('/:id/stock', gerant, asyncHandler(async (req, res) => {
  const quantite = Number(req.body.quantite);
  if (!Number.isInteger(quantite) || quantite < 0) throw new HttpError(400, 'La quantité doit être un entier positif ou nul');
  const { rows } = await db.query('UPDATE produit SET stock = $1 WHERE id = $2 RETURNING *', [quantite, entierPositif(req.params.id, 'id')]);
  if (!rows.length) throw new HttpError(404, 'Produit introuvable');
  res.json(versPublic(rows[0]));
}));

module.exports = router;
