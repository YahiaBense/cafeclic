const MINUTES_AVANT_CRENEAU = 15;
const STATUTS_COMPTES = ['PAYEE', 'EN_PREPARATION', 'PRETE', 'RECUPEREE'];

const TRANSITIONS = {
  EN_ATTENTE: ['PAYEE'],
  PAYEE: ['EN_PREPARATION', 'ANNULEE'],
  EN_PREPARATION: ['PRETE'],
  PRETE: ['RECUPEREE'],
  RECUPEREE: [],
  ANNULEE: [],
};

function arrondir(montant) {
  return Math.round(montant * 100) / 100;
}

function calculerTotal(lignes) {
  return arrondir(lignes.reduce((total, l) => total + l.quantite * Number(l.prixUnitaire), 0));
}

function sousTotal(ligne) {
  return arrondir(ligne.quantite * Number(ligne.prixUnitaire));
}

function peutPasser(de, vers) {
  return (TRANSITIONS[de] || []).includes(vers);
}

function peutAnnuler(statut) {
  return statut === 'PAYEE';
}

function placesRestantes(capaciteMax, nbCommandes) {
  return Math.max(0, capaciteMax - nbCommandes);
}

function estReservable(creneau, nbCommandes, maintenant = new Date()) {
  const debut = new Date(creneau.debut);
  const delaiOk = debut.getTime() - maintenant.getTime() >= MINUTES_AVANT_CRENEAU * 60 * 1000;
  return delaiOk && placesRestantes(creneau.capaciteMax, nbCommandes) > 0;
}

function estDisponible(produit, quantite = 1) {
  return Boolean(produit.actif) && produit.stock >= quantite;
}

function calculerEconomie(prixFormule, prixProduits) {
  return arrondir(prixProduits.reduce((s, p) => s + Number(p), 0) - Number(prixFormule));
}

function genererNumero(id) {
  return `CC-${String(id).padStart(4, '0')}`;
}

function besoinsEnStock(lignes) {
  const besoins = new Map();
  const ajouter = (id, qte) => besoins.set(id, (besoins.get(id) || 0) + qte);
  for (const l of lignes) {
    if (l.produitId) ajouter(l.produitId, l.quantite);
    if (l.formule) {
      ajouter(l.formule.platId, l.quantite);
      ajouter(l.formule.boissonId, l.quantite);
      ajouter(l.formule.dessertId, l.quantite);
    }
  }
  return besoins;
}

module.exports = {
  MINUTES_AVANT_CRENEAU,
  STATUTS_COMPTES,
  TRANSITIONS,
  calculerTotal,
  sousTotal,
  peutPasser,
  peutAnnuler,
  placesRestantes,
  estReservable,
  estDisponible,
  calculerEconomie,
  genererNumero,
  besoinsEnStock,
};
