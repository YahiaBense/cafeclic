const express = require('express');
const db = require('../db');
const { authentifier, exigerRole } = require('../middleware/auth');
const { estReservable, placesRestantes, STATUTS_COMPTES } = require('../services/regles');
const { HttpError, asyncHandler, entierPositif } = require('../utils');

const router = express.Router();

const REQUETE = `
  SELECT c.*, COUNT(co.id)::int AS nb_commandes
  FROM creneau c
  LEFT JOIN commande co ON co.creneau_id = c.id AND co.statut = ANY($1::statut_commande[])`;

const versPublic = (c, maintenant = new Date()) => {
  const creneau = { debut: c.debut, capaciteMax: c.capacite_max };
  return {
    id: c.id,
    debut: c.debut,
    fin: c.fin,
    capaciteMax: c.capacite_max,
    placesRestantes: placesRestantes(c.capacite_max, c.nb_commandes),
    reservable: estReservable(creneau, c.nb_commandes, maintenant),
  };
};

router.get('/', asyncHandler(async (req, res) => {
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : null;
  const { rows } = await db.query(
    `${REQUETE} WHERE c.debut::date = COALESCE($2::date, CURRENT_DATE) GROUP BY c.id ORDER BY c.debut`,
    [STATUTS_COMPTES, jour]
  );
  res.json(rows.map((c) => versPublic(c)));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${REQUETE} WHERE c.id = $2 GROUP BY c.id`, [STATUTS_COMPTES, entierPositif(req.params.id, 'id')]);
  if (!rows.length) throw new HttpError(404, 'Créneau introuvable');
  res.json(versPublic(rows[0]));
}));

router.post('/', authentifier, exigerRole('GERANT'), asyncHandler(async (req, res) => {
  const debut = new Date(req.body.debut);
  if (Number.isNaN(debut.getTime())) throw new HttpError(400, 'Date de début invalide');
  const duree = req.body.dureeMinutes ? entierPositif(req.body.dureeMinutes, 'dureeMinutes') : 10;
  const capacite = req.body.capaciteMax ? entierPositif(req.body.capaciteMax, 'capaciteMax') : 15;
  const fin = new Date(debut.getTime() + duree * 60 * 1000);
  const { rows } = await db.query(
    'INSERT INTO creneau (debut, fin, capacite_max) VALUES ($1, $2, $3) RETURNING *, 0 AS nb_commandes',
    [debut, fin, capacite]
  );
  res.status(201).json(versPublic(rows[0]));
}));

router.patch('/:id', authentifier, exigerRole('GERANT'), asyncHandler(async (req, res) => {
  const capacite = entierPositif(req.body.capaciteMax, 'capaciteMax');
  const { rowCount } = await db.query('UPDATE creneau SET capacite_max = $1 WHERE id = $2', [capacite, entierPositif(req.params.id, 'id')]);
  if (!rowCount) throw new HttpError(404, 'Créneau introuvable');
  const { rows } = await db.query(`${REQUETE} WHERE c.id = $2 GROUP BY c.id`, [STATUTS_COMPTES, Number(req.params.id)]);
  res.json(versPublic(rows[0]));
}));

module.exports = router;
