const express = require('express');
const db = require('../db');
const { authentifier } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../utils');
const { versPublic } = require('./auth');

const router = express.Router();
router.use(authentifier);

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM utilisateur WHERE id = $1', [req.utilisateur.id]);
  if (!rows.length) throw new HttpError(404, 'Compte introuvable');
  res.json(versPublic(rows[0]));
}));

router.patch('/', asyncHandler(async (req, res) => {
  const nom = String(req.body.nom || '').trim();
  if (!nom) throw new HttpError(400, 'Le nom est obligatoire');
  const { rows } = await db.query('UPDATE utilisateur SET nom = $1 WHERE id = $2 RETURNING *', [nom, req.utilisateur.id]);
  res.json(versPublic(rows[0]));
}));

router.delete('/', asyncHandler(async (req, res) => {
  await db.query('DELETE FROM utilisateur WHERE id = $1', [req.utilisateur.id]);
  res.status(204).end();
}));

module.exports = router;
