const test = require('node:test');
const assert = require('node:assert/strict');
const r = require('../src/services/regles');

const maintenant = new Date('2026-12-01T12:00:00+01:00');
const dans = (minutes) => new Date(maintenant.getTime() + minutes * 60000).toISOString();

test('calculerTotal additionne quantité × prix et arrondit au centime', () => {
  assert.equal(r.calculerTotal([{ quantite: 1, prixUnitaire: 7.5 }, { quantite: 2, prixUnitaire: '1.10' }]), 9.7);
  assert.equal(r.calculerTotal([]), 0);
});

test('sousTotal d\'une ligne', () => {
  assert.equal(r.sousTotal({ quantite: 3, prixUnitaire: 1.3 }), 3.9);
});

test('RG1 : un créneau plein n\'est pas réservable', () => {
  assert.equal(r.estReservable({ debut: dans(60), capaciteMax: 15 }, 15, maintenant), false);
  assert.equal(r.estReservable({ debut: dans(60), capaciteMax: 15 }, 14, maintenant), true);
});

test('RG2 : un créneau qui commence dans moins de 15 minutes n\'est pas réservable', () => {
  assert.equal(r.estReservable({ debut: dans(14), capaciteMax: 15 }, 0, maintenant), false);
  assert.equal(r.estReservable({ debut: dans(15), capaciteMax: 15 }, 0, maintenant), true);
});

test('placesRestantes ne descend jamais sous 0', () => {
  assert.equal(r.placesRestantes(15, 11), 4);
  assert.equal(r.placesRestantes(15, 20), 0);
});

test('RG3 : produit en rupture ou inactif indisponible', () => {
  assert.equal(r.estDisponible({ actif: true, stock: 0 }), false);
  assert.equal(r.estDisponible({ actif: false, stock: 10 }), false);
  assert.equal(r.estDisponible({ actif: true, stock: 2 }, 3), false);
  assert.equal(r.estDisponible({ actif: true, stock: 3 }, 3), true);
});

test('RG5 : économie d\'une formule', () => {
  assert.equal(r.calculerEconomie(7.5, [5.8, 1.0, 1.3]), 0.6);
});

test('RG6 : annulation seulement au statut PAYEE', () => {
  assert.equal(r.peutAnnuler('PAYEE'), true);
  for (const s of ['EN_ATTENTE', 'EN_PREPARATION', 'PRETE', 'RECUPEREE', 'ANNULEE']) assert.equal(r.peutAnnuler(s), false);
});

test('transitions de statut conformes aux séquences', () => {
  assert.equal(r.peutPasser('EN_ATTENTE', 'PAYEE'), true);
  assert.equal(r.peutPasser('PAYEE', 'EN_PREPARATION'), true);
  assert.equal(r.peutPasser('EN_PREPARATION', 'PRETE'), true);
  assert.equal(r.peutPasser('PRETE', 'RECUPEREE'), true);
  assert.equal(r.peutPasser('PAYEE', 'PRETE'), false, 'on ne saute pas la préparation');
  assert.equal(r.peutPasser('EN_PREPARATION', 'ANNULEE'), false, 'RG6');
  assert.equal(r.peutPasser('RECUPEREE', 'PRETE'), false);
});

test('une formule consomme le stock de ses trois produits', () => {
  const besoins = r.besoinsEnStock([
    { formule: { platId: 1, boissonId: 5, dessertId: 8 }, quantite: 2 },
    { produitId: 5, quantite: 1 },
  ]);
  assert.deepEqual(Object.fromEntries(besoins), { 1: 2, 5: 3, 8: 2 });
});

test('numéro de commande lisible', () => {
  assert.equal(r.genererNumero(42), 'CC-0042');
});
