const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'change-moi-en-production';

function creerJeton(utilisateur) {
  return jwt.sign({ id: utilisateur.id, role: utilisateur.role, nom: utilisateur.nom }, SECRET, { expiresIn: '2h' });
}

function authentifier(req, res, next) {
  const entete = req.headers.authorization || '';
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7) : null;
  if (!jeton) return res.status(401).json({ erreur: 'Authentification requise' });
  try {
    req.utilisateur = jwt.verify(jeton, SECRET);
    next();
  } catch {
    res.status(401).json({ erreur: 'Jeton invalide ou expiré' });
  }
}

const HIERARCHIE = { CLIENT: ['CLIENT'], EMPLOYE: ['EMPLOYE'], GERANT: ['GERANT', 'EMPLOYE'] };

function exigerRole(role) {
  return (req, res, next) => {
    const roles = HIERARCHIE[req.utilisateur?.role] || [];
    if (!roles.includes(role)) return res.status(403).json({ erreur: 'Accès refusé pour ce rôle' });
    next();
  };
}

module.exports = { creerJeton, authentifier, exigerRole, HIERARCHIE };
