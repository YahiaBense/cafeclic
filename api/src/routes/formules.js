const express = require('express');
const db = require('../db');
const { calculerEconomie, estDisponible } = require('../services/regles');
const { asyncHandler } = require('../utils');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await db.query(`
    SELECT f.id, f.nom, f.prix,
           to_json(pl) AS plat, to_json(bo) AS boisson, to_json(de) AS dessert
    FROM formule f
    JOIN produit pl ON pl.id = f.plat_id
    JOIN produit bo ON bo.id = f.boisson_id
    JOIN produit de ON de.id = f.dessert_id
    ORDER BY f.prix`);

  res.json(rows.map((f) => {
    const produits = [f.plat, f.boisson, f.dessert];
    return {
      id: f.id,
      nom: f.nom,
      prix: Number(f.prix),
      plat: f.plat.nom,
      boisson: f.boisson.nom,
      dessert: f.dessert.nom,
      vegetarien: produits.every((p) => p.vegetarien),
      economie: calculerEconomie(f.prix, produits.map((p) => p.prix)),
      disponible: produits.every((p) => estDisponible(p)),
    };
  }));
}));

module.exports = router;
