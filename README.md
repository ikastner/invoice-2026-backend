# Invoice-2026 Backend

Backend API pour Invoice-2026 - SaaS B2B de facturation électronique conforme Factur-X.

## Stack Technique

- **Framework** : NestJS 10.x
- **Language** : TypeScript 5.x
- **Database** : MariaDB 11.x
- **ORM** : TypeORM
- **Runtime** : Node.js 24.x

## Prérequis

- **VSCode** (obligatoire) avec extension "Dev Containers"
- **Docker Desktop** (ou Docker Engine)
- **Git**

## Setup Local avec Dev Container

### 1. Ouvrir le projet dans VSCode

```bash
cd invoice-2026-backend
code .
```

### 2. Reconstruire et ouvrir dans le Dev Container

1. Appuyer sur `F1`
2. Sélectionner "Dev Containers: Rebuild and Reopen in Container"
3. Attendre la construction du container (première fois : quelques minutes)

### 3. Installer les dépendances (dans le Dev Container)

```bash
npm install
```

### 4. Configuration de l'environnement

Créer un fichier `.env` à la racine :

```env
NODE_ENV=development
PORT=3000

# Database
DATABASE_HOST=dbms
DATABASE_PORT=3306
DATABASE_USER=dev
DATABASE_PASSWORD=devpassword
DATABASE_NAME=invoice_dev

# JWT
JWT_SECRET=your-secret-key-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-key-change-in-production
JWT_EXPIRATION=24h

# Storage S3 (Scaleway Object Storage)
AWS_ACCESS_KEY_ID=SCWH**************
AWS_SECRET_ACCESS_KEY=01d********************
STORAGE_REGION=fr-par
STORAGE_ENDPOINT=https://s3.fr-par.scw.cloud
STORAGE_BUCKET=GROUPE05-invoice-2026-pdfs

# Important: Créer le bucket avant de démarrer l'application
# npm run storage:create-bucket
```

### 5. Lancer l'application

```bash
# Mode développement (watch mode)
npm run start:dev

# L'API sera disponible sur http://localhost:3000
```

## Structure du Projet

```
invoice-2026-backend/
├── .devcontainer/              # Configuration Dev Container
├── src/                        # Code source
│   ├── main.ts                # Point d'entrée
│   ├── app.module.ts          # Module racine
│   ├── auth/                  # Module authentification
│   ├── users/                 # Module utilisateurs
│   ├── invoices/              # Module factures
│   └── ...
├── test/                       # Tests
├── docker/                     # Configuration Docker production
└── docker-compose.dev.yml      # Docker Compose pour développement
```

## Commandes Disponibles

```bash
# Développement
npm run start:dev              # Démarrage en mode développement
npm run start:debug            # Démarrage en mode debug
npm run start:prod             # Build et démarrage production

# Tests
npm run test                   # Tests unitaires
npm run test:e2e               # Tests E2E
npm run test:cov               # Tests avec couverture

# Linting
npm run lint                   # Linter
npm run format                 # Formatter

# Database
npm run migration:generate     # Générer une migration
npm run migration:run          # Exécuter les migrations
npm run migration:revert       # Revenir en arrière

# Storage
npm run storage:create-bucket  # Créer le bucket S3 Scaleway (nécessite les credentials dans .env)
```

## Database

La base de données MariaDB est disponible dans le Dev Container :

- **Host** : `dbms` (dans le container) ou `localhost` (depuis la machine)
- **Port** : `3306` (container) ou `3309` (machine locale)
- **User** : `dev`
- **Password** : `devpassword`
- **Database** : `invoice_dev`

### Connexion depuis la machine locale

```bash
mysql -h localhost -P 3309 -u dev -pdevpassword invoice_dev
```

## CI/CD

Le projet utilise GitLab CI/CD pour les tests automatiques et le déploiement.

- **Tests** : S'exécutent automatiquement sur chaque push/MR
- **Build Docker** : Se déclenche sur les tags
- **Déploiement** : Manuel sur le VPS après validation
- **Workflow GitFlow** : Features → develop → main → tag (production)

Voir `HOW_TO_RUN_PIPELINE.md` pour plus de détails.

## Documentation

Voir `docs/04_ARCHITECTURE.md` pour l'architecture complète du projet.

## Liens Utiles

- [Documentation NestJS](https://docs.nestjs.com)
- [Documentation TypeORM](https://typeorm.io)
- [Documentation MariaDB](https://mariadb.com/kb/)
