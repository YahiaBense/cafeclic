const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { authentifier, exigerRole } = require('../middleware/auth');
const regles = require('../services/regles');
const paiement = require('../services/paiement');
const notification = require('../services/notification');
const { HttpError, asyncHandler, entierPositif } = require('../utils');

const router = express.Router();
router.use(authentifier);

async function chargerLignes(executeur, commandeIds) {
  if (!commandeIds.length) return new Map();
  const { rows } = await executeur.query(`
    SELECT l.*, p.nom AS produit_nom, f.nom AS formule_nom,
           f.plat_id, f.boisson_id, f.dessert_id
    FROM ligne_commande l
    LEFT JOIN produit p ON p.id = l.produit_id
    LEFT JOIN formule f ON f.id = l.formule_id
    WHERE l.commande_id = ANY($1::int[])
    ORDER BY l.id`, [commandeIds]);
  const parCommande = new Map();
  for (const l of rows) {
    if (!parCommande.has(l.commande_id)) parCommande.set(l.commande_id, []);
    parCommande.get(l.commande_id).push(l);
  }
  return parCommande;
}

const ligneVersPublic = (l) => ({
  id: l.id,
  libelle: l.produit_nom || `Formule ${l.formule_nom}`,
  produitId: l.produit_id,
  formuleId: l.formule_id,
  quantite: l.quantite,
  prixUnitaire: Number(l.prix_unitaire),
  sousTotal: regles.sousTotal({ quantite: l.quantite, prixUnitaire: l.prix_unitaire }),
});

const STATUTS_ACTIFS = ['PAYEE', 'EN_PREPARATION', 'PRETE'];

const commandeVersPublic = (c, lignes = [], { avecJeton = false } = {}) => ({
  id: c.id,
  numero: c.numero,
  statut: c.statut,
  montantTotal: Number(c.montant_total),
  dateCreation: c.date_creation,
  creneau: c.creneau_debut ? { id: c.creneau_id, debut: c.creneau_debut, fin: c.creneau_fin } : { id: c.creneau_id },
  client: c.client_nom ? { nom: c.client_nom } : undefined,
  jetonRetrait: avecJeton && STATUTS_ACTIFS.includes(c.statut) ? c.jeton_retrait : undefined,
  lignes: lignes.map(ligneVersPublic),
});

const SELECT_COMMANDE = `
  SELECT co.*, cr.debut AS creneau_debut, cr.fin AS creneau_fin, u.nom AS client_nom, u.email AS client_email
  FROM commande co
  JOIN creneau cr ON cr.id = co.creneau_id
  JOIN utilisateur u ON u.id = co.client_id`;

router.get('/mes-commandes', exigerRole('CLIENT'), asyncHandler(async (req, res) => {
  const { rows } = await db.query(`${SELECT_COMMANDE} WHERE co.client_id = $1 AND co.statut <> 'EN_ATTENTE' ORDER BY co.date_creation DESC LIMIT 50`, [req.utilisateur.id]);
  const lignes = await chargerLignes(db, rows.map((c) => c.id));
  res.json(rows.map((c) => commandeVersPublic(c, lignes.get(c.id), { avecJeton: true })));
}));

router.get('/', exigerRole('EMPLOYE'), asyncHandler(async (req, res) => {
  const statuts = String(req.query.statut || 'PAYEE,EN_PREPARATION,PRETE').split(',')
    .filter((s) => Object.keys(regles.TRANSITIONS).includes(s));
  const params = [statuts];
  let filtre = 'co.statut = ANY($1::statut_commande[]) AND cr.debut::date = CURRENT_DATE';
  if (req.query.creneau) {
    params.push(entierPositif(req.query.creneau, 'creneau'));
    filtre += ` AND co.creneau_id = $${params.length}`;
  }
  const { rows } = await db.query(`${SELECT_COMMANDE} WHERE ${filtre} ORDER BY cr.debut, co.id`, params);
  const lignes = await chargerLignes(db, rows.map((c) => c.id));
  res.json(rows.map((c) => commandeVersPublic(c, lignes.get(c.id))));
}));

function lireLignes(body) {
  if (!Array.isArray(body.lignes) || !body.lignes.length) throw new HttpError(400, 'Le panier est vide');
  return body.lignes.map((l) => {
    const quantite = entierPositif(l.quantite, 'quantite');
    if (Boolean(l.produitId) === Boolean(l.formuleId)) throw new HttpError(400, 'Chaque ligne vise un produit ou une formule');
    return l.produitId
      ? { produitId: entierPositif(l.produitId, 'produitId'), quantite }
      : { formuleId: entierPositif(l.formuleId, 'formuleId'), quantite };
  });
}

router.post('/', exigerRole('CLIENT'), asyncHandler(async (req, res) => {
  const lignesDemandees = lireLignes(req.body);
  const creneauId = entierPositif(req.body.creneauId, 'creneauId');

  const resultat = await db.transaction(async (tx) => {
    const cr = await tx.query('SELECT * FROM creneau WHERE id = $1 FOR UPDATE', [creneauId]);
    if (!cr.rowCount) throw new HttpError(404, 'Créneau introuvable');
    const nb = await tx.query(
      'SELECT COUNT(*)::int AS n FROM commande WHERE creneau_id = $1 AND statut = ANY($2::statut_commande[])',
      [creneauId, regles.STATUTS_COMPTES]
    );
    const creneau = { debut: cr.rows[0].debut, capaciteMax: cr.rows[0].capacite_max };
    if (!regles.estReservable(creneau, nb.rows[0].n)) throw new HttpError(409, 'Ce créneau est complet ou trop proche, choisissez-en un autre');

    const produitIds = lignesDemandees.filter((l) => l.produitId).map((l) => l.produitId);
    const formuleIds = lignesDemandees.filter((l) => l.formuleId).map((l) => l.formuleId);
    const prods = await tx.query('SELECT * FROM produit WHERE id = ANY($1::int[])', [produitIds]);
    const forms = await tx.query('SELECT * FROM formule WHERE id = ANY($1::int[])', [formuleIds]);
    const produitParId = new Map(prods.rows.map((p) => [p.id, p]));
    const formuleParId = new Map(forms.rows.map((f) => [f.id, f]));

    const lignes = lignesDemandees.map((l) => {
      if (l.produitId) {
        const p = produitParId.get(l.produitId);
        if (!p || !p.actif) throw new HttpError(404, `Produit ${l.produitId} introuvable`);
        return { ...l, prixUnitaire: Number(p.prix) };
      }
      const f = formuleParId.get(l.formuleId);
      if (!f) throw new HttpError(404, `Formule ${l.formuleId} introuvable`);
      return { ...l, prixUnitaire: Number(f.prix), formule: { platId: f.plat_id, boissonId: f.boisson_id, dessertId: f.dessert_id } };
    });

    const besoins = regles.besoinsEnStock(lignes);
    const stocks = await tx.query('SELECT id, nom, stock, actif FROM produit WHERE id = ANY($1::int[]) FOR UPDATE', [[...besoins.keys()]]);
    for (const p of stocks.rows) {
      if (!regles.estDisponible(p, besoins.get(p.id))) throw new HttpError(409, `« ${p.nom} » n'est plus disponible en quantité suffisante`);
    }

    const total = regles.calculerTotal(lignes);
    const co = await tx.query(
      'INSERT INTO commande (client_id, creneau_id, montant_total) VALUES ($1, $2, $3) RETURNING id',
      [req.utilisateur.id, creneauId, total]
    );
    const commandeId = co.rows[0].id;
    const numero = regles.genererNumero(commandeId);
    await tx.query('UPDATE commande SET numero = $1 WHERE id = $2', [numero, commandeId]);
    for (const l of lignes) {
      await tx.query(
        'INSERT INTO ligne_commande (commande_id, produit_id, formule_id, quantite, prix_unitaire) VALUES ($1, $2, $3, $4, $5)',
        [commandeId, l.produitId || null, l.formuleId || null, l.quantite, l.prixUnitaire]
      );
    }

    const reponse = await paiement.encaisser(total, numero, { simulerRefus: req.body.simulerRefus === true });

    if (!reponse.accepte) {
      await tx.query("INSERT INTO paiement (commande_id, montant, statut) VALUES ($1, $2, 'REFUSE')", [commandeId, total]);
      return { accepte: false, commandeId, numero };
    }

    await tx.query(
      "INSERT INTO paiement (commande_id, montant, statut, reference_stripe) VALUES ($1, $2, 'ACCEPTE', $3)",
      [commandeId, total, reponse.reference]
    );
    for (const [produitId, quantite] of besoins) {
      await tx.query('UPDATE produit SET stock = stock - $1 WHERE id = $2', [quantite, produitId]);
    }
    const jeton = crypto.randomBytes(16).toString('hex');
    await tx.query("UPDATE commande SET statut = 'PAYEE', jeton_retrait = $1 WHERE id = $2", [jeton, commandeId]);
    return { accepte: true, commandeId };
  });

  if (!resultat.accepte) {
    return res.status(402).json({ erreur: 'Paiement refusé, réessayez', commandeId: resultat.commandeId, numero: resultat.numero });
  }
  const { rows } = await db.query(`${SELECT_COMMANDE} WHERE co.id = $1`, [resultat.commandeId]);
  const lignes = await chargerLignes(db, [resultat.commandeId]);
  res.status(201).json(commandeVersPublic(rows[0], lignes.get(resultat.commandeId), { avecJeton: true }));
}));

router.post('/:id/annulation', exigerRole('CLIENT'), asyncHandler(async (req, res) => {
  const id = entierPositif(req.params.id, 'id');
  await db.transaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM commande WHERE id = $1 AND client_id = $2 FOR UPDATE', [id, req.utilisateur.id]);
    if (!rows.length) throw new HttpError(404, 'Commande introuvable');
    if (!regles.peutAnnuler(rows[0].statut)) throw new HttpError(409, 'Votre commande est déjà en préparation, elle ne peut plus être annulée');

    const pa = await tx.query('SELECT * FROM paiement WHERE commande_id = $1', [id]);
    const remboursement = await paiement.rembourser(pa.rows[0]?.reference_stripe);
    if (!remboursement.rembourse) throw new HttpError(502, 'Le remboursement a échoué, réessayez plus tard');
    await tx.query("UPDATE paiement SET statut = 'REMBOURSE' WHERE commande_id = $1", [id]);

    const lignes = (await chargerLignes(tx, [id])).get(id) || [];
    const besoins = regles.besoinsEnStock(lignes.map((l) => ({
      produitId: l.produit_id,
      quantite: l.quantite,
      formule: l.formule_id ? { platId: l.plat_id, boissonId: l.boisson_id, dessertId: l.dessert_id } : null,
    })));
    for (const [produitId, quantite] of besoins) {
      await tx.query('UPDATE produit SET stock = stock + $1 WHERE id = $2', [quantite, produitId]);
    }
    await tx.query("UPDATE commande SET statut = 'ANNULEE', jeton_retrait = NULL WHERE id = $1", [id]);
  });
  res.json({ message: 'Commande annulée et remboursée' });
}));

router.patch('/:id/statut', exigerRole('EMPLOYE'), asyncHandler(async (req, res) => {
  const id = entierPositif(req.params.id, 'id');
  const vers = req.body.statut;
  if (!['EN_PREPARATION', 'PRETE'].includes(vers)) throw new HttpError(400, 'Statut attendu : EN_PREPARATION ou PRETE');

  const commande = await db.transaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM commande WHERE id = $1 FOR UPDATE', [id]);
    if (!rows.length) throw new HttpError(404, 'Commande introuvable');
    if (!regles.peutPasser(rows[0].statut, vers)) throw new HttpError(409, `Passage ${rows[0].statut} → ${vers} interdit`);
    const employe = vers === 'EN_PREPARATION' ? req.utilisateur.id : rows[0].employe_id;
    const maj = await tx.query('UPDATE commande SET statut = $1, employe_id = $2 WHERE id = $3 RETURNING *', [vers, employe, id]);
    return maj.rows[0];
  });

  if (vers === 'PRETE') {
    const client = await db.query('SELECT email FROM utilisateur WHERE id = $1', [commande.client_id]);
    await notification.notifierCommandePrete(commande, client.rows[0]);
  }
  res.json({ id: commande.id, numero: commande.numero, statut: commande.statut });
}));

router.post('/retrait', exigerRole('EMPLOYE'), asyncHandler(async (req, res) => {
  const jeton = String(req.body.jeton || '').trim();
  if (!jeton) throw new HttpError(400, 'Jeton manquant');
  const commande = await db.transaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM commande WHERE jeton_retrait = $1 FOR UPDATE', [jeton]);
    if (!rows.length || rows[0].statut !== 'PRETE') throw new HttpError(400, 'Retrait refusé : QR code inconnu, déjà utilisé ou commande pas prête');
    await tx.query("UPDATE commande SET statut = 'RECUPEREE', jeton_retrait = NULL WHERE id = $1", [rows[0].id]);
    return rows[0];
  });
  const { rows } = await db.query(`${SELECT_COMMANDE} WHERE co.id = $1`, [commande.id]);
  const lignes = await chargerLignes(db, [commande.id]);
  res.json(commandeVersPublic(rows[0], lignes.get(commande.id)));
}));

module.exports = router;
