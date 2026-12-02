const app = require('./app');
const { seedSiVide } = require('../db/seed');

const PORT = Number(process.env.PORT) || 3000;

async function demarrer() {
  if (process.env.AUTO_SEED === 'true') {
    for (let essai = 1; essai <= 10; essai++) {
      try {
        await seedSiVide();
        break;
      } catch (err) {
        if (essai === 10) throw err;
        console.log(`Base pas encore prête (essai ${essai}/10), nouvelle tentative dans 2 s…`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }
  app.listen(PORT, () => console.log(`API CaféClic sur http://localhost:${PORT}/api`));
}

demarrer().catch((err) => {
  console.error('Démarrage impossible :', err);
  process.exit(1);
});
