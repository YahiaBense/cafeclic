DROP TABLE IF EXISTS paiement, ligne_commande, commande, creneau, formule, produit, utilisateur CASCADE;
DROP TYPE IF EXISTS statut_commande, statut_paiement, categorie, type_client, role_utilisateur CASCADE;

CREATE TYPE statut_commande AS ENUM ('EN_ATTENTE', 'PAYEE', 'EN_PREPARATION', 'PRETE', 'RECUPEREE', 'ANNULEE');
CREATE TYPE statut_paiement AS ENUM ('EN_ATTENTE', 'ACCEPTE', 'REFUSE', 'REMBOURSE');
CREATE TYPE categorie AS ENUM ('PLAT', 'BOISSON', 'DESSERT');
CREATE TYPE type_client AS ENUM ('ETUDIANT', 'PERSONNEL');
CREATE TYPE role_utilisateur AS ENUM ('CLIENT', 'EMPLOYE', 'GERANT');

CREATE TABLE utilisateur (
  id                SERIAL PRIMARY KEY,
  nom               VARCHAR(100) NOT NULL,
  email             VARCHAR(255) NOT NULL UNIQUE,
  mot_de_passe_hash VARCHAR(100) NOT NULL,
  role              role_utilisateur NOT NULL DEFAULT 'CLIENT',
  type_client       type_client,
  matricule         VARCHAR(20),
  date_creation     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((role = 'CLIENT' AND type_client IS NOT NULL) OR (role <> 'CLIENT' AND matricule IS NOT NULL))
);

CREATE TABLE produit (
  id          SERIAL PRIMARY KEY,
  nom         VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  prix        NUMERIC(6,2) NOT NULL CHECK (prix >= 0),
  categorie   categorie NOT NULL,
  vegetarien  BOOLEAN NOT NULL DEFAULT false,
  allergenes  TEXT[] NOT NULL DEFAULT '{}',
  stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  actif       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE formule (
  id         SERIAL PRIMARY KEY,
  nom        VARCHAR(100) NOT NULL,
  prix       NUMERIC(6,2) NOT NULL CHECK (prix >= 0),
  plat_id    INTEGER NOT NULL REFERENCES produit(id),
  boisson_id INTEGER NOT NULL REFERENCES produit(id),
  dessert_id INTEGER NOT NULL REFERENCES produit(id)
);

CREATE TABLE creneau (
  id           SERIAL PRIMARY KEY,
  debut        TIMESTAMPTZ NOT NULL,
  fin          TIMESTAMPTZ NOT NULL,
  capacite_max INTEGER NOT NULL DEFAULT 15 CHECK (capacite_max > 0),
  CHECK (fin > debut)
);

CREATE TABLE commande (
  id             SERIAL PRIMARY KEY,
  numero         VARCHAR(20) UNIQUE,
  client_id      INTEGER NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
  creneau_id     INTEGER NOT NULL REFERENCES creneau(id),
  employe_id     INTEGER REFERENCES utilisateur(id),
  statut         statut_commande NOT NULL DEFAULT 'EN_ATTENTE',
  montant_total  NUMERIC(8,2) NOT NULL DEFAULT 0,
  jeton_retrait  VARCHAR(64) UNIQUE,
  date_creation  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ligne_commande (
  id            SERIAL PRIMARY KEY,
  commande_id   INTEGER NOT NULL REFERENCES commande(id) ON DELETE CASCADE,
  produit_id    INTEGER REFERENCES produit(id),
  formule_id    INTEGER REFERENCES formule(id),
  quantite      INTEGER NOT NULL CHECK (quantite > 0),
  prix_unitaire NUMERIC(6,2) NOT NULL,
  CHECK ((produit_id IS NULL) <> (formule_id IS NULL))
);

CREATE TABLE paiement (
  id               SERIAL PRIMARY KEY,
  commande_id      INTEGER NOT NULL UNIQUE REFERENCES commande(id) ON DELETE CASCADE,
  montant          NUMERIC(8,2) NOT NULL,
  statut           statut_paiement NOT NULL DEFAULT 'EN_ATTENTE',
  reference_stripe VARCHAR(100),
  date             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_commande_creneau_statut ON commande (creneau_id, statut);
CREATE INDEX idx_commande_client ON commande (client_id);
