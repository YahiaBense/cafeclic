const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

const MOT_DE_PASSE_DEMO = 'motdepasse';

async function seed() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  const hash = await bcrypt.hash(MOT_DE_PASSE_DEMO, 10);

  await pool.query(
    `INSERT INTO utilisateur (nom, email, mot_de_passe_hash, role, type_client, matricule) VALUES
     ('M. Sananes', 'sananes@esgi.fr', $1, 'GERANT', NULL, 'G001'),
     ('Karim', 'karim@esgi.fr', $1, 'EMPLOYE', NULL, 'E001'),
     ('Yahia Benserradj', 'yahia@esgi.fr', $1, 'CLIENT', 'ETUDIANT', NULL),
     ('Karen', 'karen@esgi.fr', $1, 'CLIENT', 'PERSONNEL', NULL)`,
    [hash]
  );

  await pool.query(`
    INSERT INTO produit (nom, description, prix, categorie, vegetarien, allergenes, stock) VALUES
     ('Wrap poulet', 'Poulet rôti, crudités, sauce yaourt', 5.80, 'PLAT', false, '{gluten,lait}', 12),
     ('Salade quinoa', 'Quinoa, feta, concombre, tomates', 5.50, 'PLAT', true, '{lait}', 8),
     ('Sandwich jambon-beurre', 'Baguette, jambon, beurre', 3.90, 'PLAT', false, '{gluten,lait}', 15),
     ('Croque végétarien', 'Pain de mie, emmental, champignons', 4.50, 'PLAT', true, '{gluten,lait}', 10),
     ('Eau minérale 50 cl', '', 1.00, 'BOISSON', true, '{}', 40),
     ('Jus d''orange 33 cl', '', 1.80, 'BOISSON', true, '{}', 20),
     ('Café', 'Expresso', 1.20, 'BOISSON', true, '{}', 100),
     ('Compote pomme', 'Gourde 90 g', 1.30, 'DESSERT', true, '{}', 25),
     ('Cookie chocolat', '', 1.80, 'DESSERT', true, '{gluten,lait,oeuf}', 0),
     ('Yaourt fruits rouges', '', 1.40, 'DESSERT', true, '{lait}', 18)`);

  await pool.query(`
    INSERT INTO formule (nom, prix, plat_id, boisson_id, dessert_id) VALUES
     ('Midi', 7.50, 1, 5, 8),
     ('Veggie', 7.80, 2, 6, 10),
     ('Express', 5.90, 3, 5, 8)`);

  await pool.query(`
    INSERT INTO creneau (debut, fin, capacite_max)
    SELECT d, d + interval '10 minutes', 15
    FROM generate_series(CURRENT_DATE + time '08:00', CURRENT_DATE + time '17:50', interval '10 minutes') AS d
    UNION ALL
    SELECT d, d + interval '10 minutes', 15
    FROM generate_series(CURRENT_DATE + 1 + time '08:00', CURRENT_DATE + 1 + time '17:50', interval '10 minutes') AS d`);

  console.log(`Base initialisée. Comptes de démonstration (mot de passe « ${MOT_DE_PASSE_DEMO} ») :`);
  console.log('  sananes@esgi.fr (gérant) · karim@esgi.fr (employé) · yahia@esgi.fr (étudiant) · karen@esgi.fr (personnel)');
}

async function seedSiVide() {
  const { rows } = await pool.query("SELECT to_regclass('public.utilisateur') AS t");
  if (rows[0].t) return;
  await seed();
}

if (require.main === module) {
  seed()
    .then(() => pool.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seed, seedSiVide };
