# Guide de Test - Factur-X (Profil BASIC)

Ce guide explique comment tester l'implémentation complète de la conformité Factur-X.

## 📋 Prérequis

1. **Dépendances installées** :
```bash
cd invoice-2026-backend
npm install
```

2. **Base de données initialisée** :
```bash
npm run db:init
```

3. **Serveur démarré** :
```bash


```

Le serveur sera accessible sur `http://localhost:3000` et la documentation Swagger sur `http://localhost:3000/api/docs`.

---

## 🧪 Méthode 1 : Test via Swagger UI (Recommandé)

### Étape 1 : Authentification

1. Ouvrir `http://localhost:3000/api/docs`
2. Utiliser l'endpoint `POST /auth/login` pour obtenir un token JWT
3. Cliquer sur le bouton **"Authorize"** (en haut à droite) et coller le token

### Étape 2 : Créer une facture en brouillon

**Endpoint** : `POST /invoices`

**Body** :
```json
{
  "accountId": "uuid-de-votre-compte",
  "clientId": "uuid-de-votre-client",
  "issueDate": "2026-01-15",
  "notes": "Facture de test Factur-X",
  "lines": [
    {
      "label": "Consultation technique",
      "description": "Développement API",
      "quantity": 10,
      "unit": "heure",
      "unitPriceHT": 80.00,
      "vatRate": 20
    },
    {
      "label": "Hébergement",
      "quantity": 1,
      "unit": "mois",
      "unitPriceHT": 50.00,
      "vatRate": 20
    }
  ]
}
```

**Vérification** :
- ✅ La facture est créée avec `status: "draft"`
- ✅ Les montants sont calculés automatiquement (HT, TVA, TTC)

### Étape 3 : Finaliser la facture

**Endpoint** : `PATCH /invoices/{id}/finalize`

**Vérification** :
- ✅ Le statut passe à `"validated"`
- ✅ Le champ `validatedAt` est renseigné

### Étape 4 : Verrouiller la facture (Admin uniquement)

**Endpoint** : `PATCH /invoices/{id}/lock`

**Vérification** :
- ✅ Le statut passe à `"locked"`
- ✅ Le champ `lockedAt` est renseigné

### Étape 5 : Publier la facture (Génération PDF Factur-X)

**Endpoint** : `PATCH /invoices/{id}/publish`

**Vérification** :
- ✅ Le statut passe à `"published"`
- ✅ Un numéro unique est généré : `"FAC-2026-001"` (format FAC-YYYY-NNN)
- ✅ Le champ `publishedAt` est renseigné
- ✅ Le champ `pdfPath` contient le chemin du PDF généré : `/uploads/pdfs/invoice-{id}-{timestamp}.pdf`
- ✅ Le fichier PDF existe physiquement dans `uploads/pdfs/`

### Étape 6 : Télécharger le PDF Factur-X

**Endpoint** : `GET /invoices/{id}/pdf`

**Vérification** :
- ✅ Le PDF est téléchargé avec succès
- ✅ Le nom du fichier est `facture-FAC-2026-001.pdf`

### Étape 7 : Mettre à jour le statut de paiement

**Endpoint** : `PATCH /invoices/{id}/payment-status`

**Body** :
```json
{
  "paymentStatus": "paid"
}
```

**Vérification** :
- ✅ Le statut de paiement est mis à jour
- ✅ Les valeurs possibles : `"unpaid"`, `"partially_paid"`, `"paid"`

### Étape 8 : Tester l'immuabilité

**Tentative de modification** :
- ✅ `PATCH /invoices/{id}` sur une facture publiée → **403 Forbidden**
- ✅ `DELETE /invoices/{id}` sur une facture publiée → **403 Forbidden**

---

## 🔍 Méthode 2 : Vérification du PDF généré

### Vérifier que le XML est intégré dans le PDF

#### Option A : Avec un outil en ligne
1. Télécharger le PDF via `GET /invoices/{id}/pdf`
2. Aller sur https://www.pdf24.org/fr/pdf-editor
3. Ouvrir le PDF et vérifier les pièces jointes
4. Le fichier `factur-x.xml` doit être présent

#### Option B : Avec Python (script de vérification)

Créer un fichier `verify-pdf.py` :

```python
import sys
from PyPDF2 import PdfReader

def verify_facturx_pdf(pdf_path):
    reader = PdfReader(pdf_path)
    
    # Vérifier les métadonnées
    metadata = reader.metadata
    print("📄 Métadonnées PDF:")
    print(f"  - Titre: {metadata.get('/Title', 'N/A')}")
    print(f"  - Auteur: {metadata.get('/Author', 'N/A')}")
    
    # Vérifier les fichiers attachés
    if '/EmbeddedFiles' in reader.trailer['/Root']:
        print("\n✅ Fichiers attachés trouvés!")
        embedded = reader.trailer['/Root']['/EmbeddedFiles']
        for file in embedded['/Names']:
            if isinstance(file, str) and 'factur-x.xml' in file.lower():
                print(f"  ✅ factur-x.xml trouvé: {file}")
    else:
        print("\n❌ Aucun fichier attaché trouvé")
    
    # Vérifier le nombre de pages
    print(f"\n📊 Nombre de pages: {len(reader.pages)}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python verify-pdf.py <chemin-vers-pdf>")
        sys.exit(1)
    verify_facturx_pdf(sys.argv[1])
```

**Installation** :
```bash
pip install PyPDF2
python verify-pdf.py uploads/pdfs/invoice-{id}-{timestamp}.pdf
```

#### Option C : Avec pdf-lib (Node.js)

Créer un fichier `verify-pdf.js` :

```javascript
const { PDFDocument } = require('pdf-lib');
const fs = require('fs');

async function verifyFacturXPdf(pdfPath) {
  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  
  // Vérifier les métadonnées
  const metadata = pdfDoc.getSubject();
  console.log('📄 Métadonnées:', metadata);
  
  // Vérifier les fichiers attachés
  const catalog = pdfDoc.catalog;
  if (catalog.get('AF')) {
    console.log('✅ Fichiers attachés trouvés!');
  } else {
    console.log('❌ Aucun fichier attaché trouvé');
  }
}

const pdfPath = process.argv[2];
if (!pdfPath) {
  console.error('Usage: node verify-pdf.js <chemin-vers-pdf>');
  process.exit(1);
}

verifyFacturXPdf(pdfPath).catch(console.error);
```

**Exécution** :
```bash
node verify-pdf.js uploads/pdfs/invoice-{id}-{timestamp}.pdf
```

### Vérifier le contenu du XML

Extraire le XML du PDF et vérifier sa structure :

```bash
# Avec pdftk (si installé)
pdftk invoice-{id}-{timestamp}.pdf unpack_files output .
cat factur-x.xml

# Vérifier la présence de l'identifiant de conformité
grep "urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic" factur-x.xml
```

**Vérifications XML** :
- ✅ Namespace `rsm:CrossIndustryInvoice` présent
- ✅ Identifiant de conformité : `urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic`
- ✅ Toutes les lignes de facture sont présentes
- ✅ Informations vendeur (Company) complètes
- ✅ Informations acheteur (Client) complètes
- ✅ Totaux (HT, TVA, TTC) corrects

---

## 🧪 Méthode 3 : Test avec cURL (Ligne de commande)

### 1. Authentification
```bash
TOKEN=$(curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"votre-email@example.com","password":"votre-mot-de-passe"}' \
  | jq -r '.access_token')

echo "Token: $TOKEN"
```

### 2. Créer une facture
```bash
INVOICE_ID=$(curl -X POST http://localhost:3000/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "uuid-compte",
    "clientId": "uuid-client",
    "issueDate": "2026-01-15",
    "lines": [{
      "label": "Test Factur-X",
      "quantity": 1,
      "unit": "pièce",
      "unitPriceHT": 100.00,
      "vatRate": 20
    }]
  }' | jq -r '.id')

echo "Invoice ID: $INVOICE_ID"
```

### 3. Finaliser → Verrouiller → Publier
```bash
# Finaliser
curl -X PATCH "http://localhost:3000/invoices/$INVOICE_ID/finalize" \
  -H "Authorization: Bearer $TOKEN"

# Verrouiller (Admin uniquement)
curl -X PATCH "http://localhost:3000/invoices/$INVOICE_ID/lock" \
  -H "Authorization: Bearer $TOKEN"

# Publier (génère le PDF Factur-X)
curl -X PATCH "http://localhost:3000/invoices/$INVOICE_ID/publish" \
  -H "Authorization: Bearer $TOKEN" | jq '.pdfPath'
```

### 4. Télécharger le PDF
```bash
curl -X GET "http://localhost:3000/invoices/$INVOICE_ID/pdf" \
  -H "Authorization: Bearer $TOKEN" \
  -o "facture-test.pdf"
```

### 5. Mettre à jour le statut de paiement
```bash
curl -X PATCH "http://localhost:3000/invoices/$INVOICE_ID/payment-status" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"paymentStatus": "paid"}'
```

---

## ✅ Checklist de Validation Complète

### Fonctionnalités Core
- [ ] Création de facture en brouillon fonctionne
- [ ] Finalisation (DRAFT → VALIDATED) fonctionne
- [ ] Verrouillage (VALIDATED → LOCKED) fonctionne
- [ ] Publication (LOCKED → PUBLISHED) fonctionne
- [ ] Numéro unique généré (FAC-YYYY-NNN)
- [ ] PDF généré et sauvegardé

### Conformité Factur-X
- [ ] XML généré avec les namespaces corrects (`rsm`, `ram`, `qdt`, `udt`)
- [ ] Identifiant de conformité présent : `urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic`
- [ ] XML attaché au PDF avec le nom `factur-x.xml`
- [ ] Métadonnées XMP PDF/A-3 présentes
- [ ] Métadonnées Factur-X (DocumentType, Version, ConformanceLevel) présentes
- [ ] Toutes les lignes de facture dans le XML
- [ ] Informations vendeur/acheteur complètes
- [ ] Totaux (HT, TVA, TTC) corrects dans le XML

### Immuabilité
- [ ] Impossible de modifier une facture publiée
- [ ] Impossible de supprimer une facture publiée
- [ ] PDF stocké de manière définitive

### Payment Tracking
- [ ] Mise à jour du statut de paiement fonctionne
- [ ] Seules les factures publiées peuvent avoir un statut de paiement
- [ ] Les valeurs `unpaid`, `partially_paid`, `paid` sont acceptées

---

## 🐛 Dépannage

### Erreur : "PDF not available"
- Vérifier que la facture est bien publiée (`status: "published"`)
- Vérifier que le fichier existe dans `uploads/pdfs/`

### Erreur : "Missing company/account/client relation"
- S'assurer que toutes les relations sont chargées lors de la publication
- Vérifier que `company`, `account`, et `client` sont bien renseignés en base

### Erreur : Puppeteer ne démarre pas
- Vérifier que les dépendances système sont installées (Chrome/Chromium)
- En Docker, ajouter `--no-sandbox` dans les args Puppeteer (déjà fait)

### Le XML n'apparaît pas dans le PDF
- Vérifier que `pdf-lib` est bien installé
- Vérifier les logs du serveur pour des erreurs lors de l'attachement

---

## 📚 Ressources

- [Documentation Factur-X](https://www.factur-x.fr/)
- [Spécification EN 16931](https://www.cen.eu/work/areas/ICT/eInvoice/Pages/default.aspx)
- [Swagger UI](http://localhost:3000/api/docs)

---

**Note** : Pour un test de conformité complet, utiliser un validateur Factur-X officiel (ex: https://www.factur-x.fr/validation).
