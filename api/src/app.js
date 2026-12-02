const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/sante', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/moi', require('./routes/moi'));
app.use('/api/produits', require('./routes/produits'));
app.use('/api/formules', require('./routes/formules'));
app.use('/api/creneaux', require('./routes/creneaux'));
app.use('/api/commandes', require('./routes/commandes'));
app.use('/api/statistiques', require('./routes/statistiques'));

app.use((req, res) => res.status(404).json({ erreur: 'Route inconnue' }));

app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ erreur: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'JSON invalide' });
  console.error(err);
  res.status(500).json({ erreur: 'Erreur interne du serveur' });
});

module.exports = app;
