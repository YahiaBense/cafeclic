const test = require('node:test');
const assert = require('node:assert/strict');
const { creerJeton, authentifier, exigerRole } = require('../src/middleware/auth');

function reponse() {
  return {
    code: 200,
    corps: null,
    status(c) { this.code = c; return this; },
    json(b) { this.corps = b; return this; },
  };
}

function appeler(middleware, req) {
  const res = reponse();
  let suivant = false;
  middleware(req, res, () => { suivant = true; });
  return { res, suivant };
}

test('sans jeton : 401', () => {
  const { res, suivant } = appeler(authentifier, { headers: {} });
  assert.equal(suivant, false);
  assert.equal(res.code, 401);
});

test('jeton valide : utilisateur reconnu', () => {
  const jeton = creerJeton({ id: 7, role: 'CLIENT', nom: 'Léa' });
  const req = { headers: { authorization: `Bearer ${jeton}` } };
  const { suivant } = appeler(authentifier, req);
  assert.equal(suivant, true);
  assert.equal(req.utilisateur.id, 7);
});

test('un client ne peut pas accéder aux routes employé', () => {
  const { res, suivant } = appeler(exigerRole('EMPLOYE'), { utilisateur: { role: 'CLIENT' } });
  assert.equal(suivant, false);
  assert.equal(res.code, 403);
});

test('le gérant hérite des droits de l\'employé', () => {
  assert.equal(appeler(exigerRole('EMPLOYE'), { utilisateur: { role: 'GERANT' } }).suivant, true);
  assert.equal(appeler(exigerRole('GERANT'), { utilisateur: { role: 'GERANT' } }).suivant, true);
});

test('un employé ne peut pas gérer les stocks', () => {
  assert.equal(appeler(exigerRole('GERANT'), { utilisateur: { role: 'EMPLOYE' } }).suivant, false);
});
