const express = require('express');
const db = require('../db');
const { authentifier, exigerRole } = require('../middleware/auth');
const { STATUTS_COMPTES } = require('../services/regles');
const { HttpError, asyncHandler } = require('../utils');

const router = express.Router();
router.use(authentifier, exigerRole('GERANT'));

const DATE = /^\d{4}-\d{2}-\d{2}$/;

router.get('/', asyncHandler(async (req, res) => {
  const du = req.query.du || new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  const au = req.query.au || new Date().toISOString().slice(0, 10);
  if (!DATE.test(du) || !DATE.test(au)) throw new HttpError(400, 'Dates au format AAAA-MM-JJ');
  const params = [STATUTS_COMPTES, du, au];
  const periode = 'co.statut = ANY($1::statut_commande[]) AND co.date_creation::date BETWEEN $2::date AND $3::date';

  const totaux = await db.query(
    `SELECT COUNT(*)::int AS nb_commandes, COALESCE(SUM(co.montant_total), 0) AS chiffre_affaires
     FROM commande co WHERE ${periode}`, params);

  const parType = await db.query(
    `SELECT u.type_client, COUNT(*)::int AS nb_commandes, COALESCE(SUM(co.montant_total), 0) AS chiffre_affaires
     FROM commande co JOIN utilisateur u ON u.id = co.client_id
     WHERE ${periode} GROUP BY u.type_client`, params);

  const top = await db.query(
    `SELECT COALESCE(p.nom, 'Formule ' || f.nom) AS libelle, SUM(l.quantite)::int AS quantite
     FROM ligne_commande l
     JOIN commande co ON co.id = l.commande_id
     LEFT JOIN produit p ON p.id = l.produit_id
     LEFT JOIN formule f ON f.id = l.formule_id
     WHERE ${periode}
     GROUP BY 1 ORDER BY quantite DESC LIMIT 5`, params);

  const annulations = await db.query(
    `SELECT COUNT(*)::int AS n FROM commande co
     WHERE co.statut = 'ANNULEE' AND co.date_creation::date BETWEEN $1::date AND $2::date`, [du, au]);

  res.json({
    du,
    au,
    nbCommandes: totaux.rows[0].nb_commandes,
    chiffreAffaires: Number(totaux.rows[0].chiffre_affaires),
    annulations: annulations.rows[0].n,
    parTypeClient: parType.rows.map((r) => ({ typeClient: r.type_client, nbCommandes: r.nb_commandes, chiffreAffaires: Number(r.chiffre_affaires) })),
    topProduits: top.rows,
  });
}));

module.exports = router;
