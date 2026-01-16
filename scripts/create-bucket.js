const { S3Client, CreateBucketCommand, HeadBucketCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');

/**
 * Script pour créer un bucket Scaleway Object Storage
 * Usage: node scripts/create-bucket.js
 * 
 * Charge automatiquement les variables depuis le fichier .env à la racine du projet
 */

// Charger le fichier .env
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) {
    console.warn('⚠️  Fichier .env non trouvé. Les variables d\'environnement doivent être définies manuellement.');
    return;
  }

  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmedLine = line.trim();
    // Ignorer les lignes vides et les commentaires
    if (trimmedLine && !trimmedLine.startsWith('#')) {
      const [key, ...valueParts] = trimmedLine.split('=');
      if (key && valueParts.length > 0) {
        const value = valueParts.join('=').trim();
        // Supprimer les guillemets si présents
        const cleanValue = value.replace(/^["']|["']$/g, '');
        if (!process.env[key.trim()]) {
          process.env[key.trim()] = cleanValue;
        }
      }
    }
  });
}

// Charger les variables d'environnement depuis .env
loadEnvFile();

const bucketName = process.env.STORAGE_BUCKET || 'GROUPE05-invoice-2026-pdfs';
const region = process.env.STORAGE_REGION || 'fr-par';
const endpoint = process.env.STORAGE_ENDPOINT || 'https://s3.fr-par.scw.cloud';

const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

if (!accessKeyId || !secretAccessKey) {
  console.error('❌ Erreur: AWS_ACCESS_KEY_ID et AWS_SECRET_ACCESS_KEY doivent être définis dans les variables d\'environnement');
  process.exit(1);
}

const s3Client = new S3Client({
  region: region,
  endpoint: endpoint,
  credentials: {
    accessKeyId: accessKeyId,
    secretAccessKey: secretAccessKey,
  },
});

async function checkBucketExists(bucketName) {
  try {
    const command = new HeadBucketCommand({
      Bucket: bucketName,
    });
    await s3Client.send(command);
    return true;
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw error;
  }
}

async function testConnection() {
  try {
    const { ListBucketsCommand } = require('@aws-sdk/client-s3');
    const command = new ListBucketsCommand({});
    await s3Client.send(command);
    return true;
  } catch (error) {
    console.error(`❌ Erreur de connexion: ${error.message}`);
    if (error.$metadata?.httpStatusCode === 403) {
      console.error(`💡 Les credentials ne semblent pas valides ou n'ont pas les permissions nécessaires.`);
    }
    return false;
  }
}

async function createBucket() {
  try {
    // Test de connexion d'abord
    console.log(`🔌 Test de connexion à Scaleway Object Storage...`);
    const connected = await testConnection();
    if (!connected) {
      console.error(`❌ Impossible de se connecter à Scaleway. Vérifiez vos credentials.`);
      process.exit(1);
    }
    console.log(`✅ Connexion réussie !\n`);

    console.log(`🔍 Vérification de l'existence du bucket "${bucketName}"...`);
    
    const exists = await checkBucketExists(bucketName);
    if (exists) {
      console.log(`ℹ️  Le bucket "${bucketName}" existe déjà.`);
      return;
    }

    console.log(`📦 Création du bucket "${bucketName}"...`);
    
    const command = new CreateBucketCommand({
      Bucket: bucketName,
    });
    
    await s3Client.send(command);
    console.log(`✅ Bucket "${bucketName}" créé avec succès !`);
    console.log(`📝 Configuration à ajouter dans votre .env :`);
    console.log(`   STORAGE_BUCKET=${bucketName}`);
    
  } catch (error) {
    if (error.name === 'BucketAlreadyOwnedByYou') {
      console.log(`ℹ️  Le bucket "${bucketName}" existe déjà et vous en êtes propriétaire.`);
    } else if (error.name === 'BucketAlreadyExists') {
      console.log(`⚠️  Le bucket "${bucketName}" existe déjà mais appartient à un autre compte.`);
    } else {
      console.error(`❌ Erreur lors de la création du bucket: ${error.message}`);
      console.error(`   Code d'erreur: ${error.name || 'Unknown'}`);
      if (error.$metadata) {
        console.error(`   Status HTTP: ${error.$metadata.httpStatusCode}`);
      }
      if (error.message.includes('InvalidBucketName') || bucketName !== bucketName.toLowerCase()) {
        console.error(`💡 Conseil: Les noms de buckets doivent être en minuscules et ne contenir que des lettres, chiffres et tirets.`);
        console.error(`   Nom actuel: "${bucketName}"`);
        console.error(`   Nom suggéré: "${bucketName.toLowerCase()}"`);
      }
      if (!accessKeyId || !secretAccessKey) {
        console.error(`💡 Conseil: Vérifiez que AWS_ACCESS_KEY_ID et AWS_SECRET_ACCESS_KEY sont correctement définis dans votre .env`);
      }
      process.exit(1);
    }
  }
}

createBucket();
