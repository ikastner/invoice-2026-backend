import { Injectable, Logger } from '@nestjs/common';
import { create } from 'xmlbuilder2';
import {
  PDFDict,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  PDFStream,
  PDFRawStream,
} from 'pdf-lib';
import { Invoice } from '../entities/invoice.entity';
import { Account } from '../entities/account.entity';
import { Company } from '../entities/company.entity';
import { Client } from '../entities/client.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { PdfGeneratorService } from './pdf-generator.service';
import { ObjectStorageService } from '../storage/object-storage.service';

const execAsync = promisify(exec);

/**
 * Normalise le texte pour les polices WinAnsi/Standard de pdf-lib
 * Remplace les caractères Unicode non supportés par leurs équivalents ASCII
 */
function sanitizeTextForPdf(text: string): string {
  if (!text) return '';
  return text
    // Espaces fines insécables (utilisées par toLocaleString fr-FR)
    .replace(/\u202F/g, ' ')  // NARROW NO-BREAK SPACE
    .replace(/\u00A0/g, ' ')  // NO-BREAK SPACE
    // Tirets et traits d'union
    .replace(/[\u2010-\u2015]/g, '-') // Différents types de tirets
    .replace(/\u2212/g, '-')  // MINUS SIGN
    // Guillemets
    .replace(/[\u2018\u2019]/g, "'") // Single quotes
    .replace(/[\u201C\u201D]/g, '"') // Double quotes
    .replace(/[\u00AB\u00BB]/g, '"') // Guillemets français
    // Points de suspension
    .replace(/\u2026/g, '...')
    // Autres caractères problématiques
    .replace(/\u2022/g, '*')  // Bullet point
    .replace(/\u2013/g, '-')  // EN DASH
    .replace(/\u2014/g, '--'); // EM DASH
}

const FACTURX_PROFILE_ID =
  'urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic';
const FACTURX_XML_FILENAME = 'factur-x.xml';

@Injectable()
export class FacturXService {
  private readonly logger = new Logger(FacturXService.name);

  constructor(
    private readonly pdfGeneratorService: PdfGeneratorService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /**
   * Génère un PDF Factur-X conforme (PDF/A-3 avec XML intégré)
   * @param invoice La facture avec toutes ses relations chargées
   * @returns Le chemin relatif du PDF généré
   */
  async generateFacturXPDF(invoice: Invoice): Promise<string> {
    try {
      // Vérifier que toutes les relations nécessaires sont présentes
      if (!invoice.company) {
        throw new Error(`Invoice ${invoice.id} is missing company relation. Cannot generate PDF.`);
      }
      if (!invoice.account) {
        throw new Error(`Invoice ${invoice.id} is missing account relation. Cannot generate PDF.`);
      }
      if (!invoice.client) {
        throw new Error(`Invoice ${invoice.id} is missing client relation. Cannot generate PDF.`);
      }

      // Essayer d'utiliser Puppeteer/Browserless pour un PDF professionnel
      let pdfBuffer: Buffer;
      try {
        this.logger.log('Génération PDF avec Puppeteer/Browserless...');
        pdfBuffer = await this.pdfGeneratorService.generateInvoicePdf(invoice);
        this.logger.log('PDF généré avec succès via Puppeteer');
      } catch (puppeteerError) {
        // Fallback sur la méthode simple si Browserless n'est pas disponible
        this.logger.warn(`Puppeteer non disponible, fallback sur pdf-lib: ${puppeteerError.message}`);
        pdfBuffer = await this.generateSimpleInvoicePdf(invoice);
      }

      // 2. Générer le XML Factur-X (Profil BASIC)
      const xmlContent = this.generateFacturXXML(invoice);

      // 3. Attacher le XML et déclarer les métadonnées PDF/A-3
      const enrichedPdfBuffer = await this.attachFacturXXmlToPdf(Buffer.from(pdfBuffer), xmlContent);

      // 4. Convertir en PDF/A-3 avec Ghostscript si disponible (utilise un fichier temporaire local)
      const timestamp = Date.now();
      let finalPdfBuffer: Buffer = enrichedPdfBuffer;
      const uploadsDir = path.join(process.cwd(), 'uploads');
      const pdfsDir = path.join(uploadsDir, 'pdfs');
      
      // Créer le répertoire temporaire si nécessaire pour Ghostscript
      await fs.mkdir(pdfsDir, { recursive: true }).catch(() => {});
      
      const tempFileName = `invoice-${invoice.id}-${timestamp}-temp.pdf`;
      const tempFilePath = path.join(pdfsDir, tempFileName);
      const finalFileName = `invoice-${invoice.id}-${timestamp}.pdf`;
      const finalFilePath = path.join(pdfsDir, finalFileName);
      
      try {
        // Sauvegarder temporairement pour Ghostscript
        await fs.writeFile(tempFilePath, enrichedPdfBuffer);
        
        // Convertir en PDF/A-3 avec Ghostscript
        await this.convertToPdfA3(tempFilePath, finalFilePath, xmlContent);
        
        // Lire le PDF/A-3 converti
        finalPdfBuffer = await fs.readFile(finalFilePath);
        
        // Nettoyer les fichiers temporaires
        await fs.unlink(tempFilePath).catch(() => {});
        await fs.unlink(finalFilePath).catch(() => {});
        
        this.logger.log(`PDF/A-3 conforme généré avec Ghostscript`);
      } catch (gsError) {
        this.logger.warn(`Ghostscript non disponible, utilisation du PDF standard: ${gsError.message}`);
        // Nettoyer le fichier temporaire s'il existe
        await fs.unlink(tempFilePath).catch(() => {});
        await fs.unlink(finalFilePath).catch(() => {});
        // Utiliser le PDF enrichi directement
        finalPdfBuffer = enrichedPdfBuffer;
      }

      // 5. Upload vers S3
      const s3Key = `pdfs/invoice-${invoice.id}-${timestamp}.pdf`;
      await this.objectStorage.upload(finalPdfBuffer, s3Key, 'application/pdf');

      this.logger.log(`PDF Factur-X uploadé vers S3 : ${s3Key}`);
      return s3Key;
    } catch (error) {
      this.logger.error(`Erreur lors de la génération du PDF Factur-X : ${error.message}`, error.stack);
      throw error;
    }
  }


  /**
   * Génère un PDF minimaliste en noir et blanc sans HTML/CSS, pour éviter tout problème de police.
   */
  private async generateSimpleInvoicePdf(invoice: Invoice): Promise<Buffer> {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

    const page = doc.addPage([595, 842]); // A4 en points
    const margin = 40;
    const textColor = rgb(0.12, 0.12, 0.15);
    const mutedColor = rgb(0.35, 0.35, 0.4);
    const lineColor = rgb(0.8, 0.8, 0.82);
    const headerBg = rgb(0.95, 0.95, 0.95);
    const totalsBg = rgb(0.9, 0.9, 0.92);

    let cursorY = page.getHeight() - margin;

    const drawText = (text: string, x: number, y: number, size = 11, bold = false, color = textColor) => {
      // Nettoyer le texte pour éviter les erreurs de caractères Unicode non supportés
      const safeText = sanitizeTextForPdf(text);
      page.drawText(safeText, {
        x,
        y,
        size,
        font: bold ? fontBold : font,
        color,
      });
    };

    const leftX = margin;
    const rightX = page.getWidth() - margin;

    // Colonnes du tableau
    const colDesc = leftX;
    const colQty = leftX + 240;
    const colUnit = leftX + 300;
    const colVat = leftX + 380;
    const colTotal = rightX - 70;

    // En-tête
    drawText(invoice.company?.name || 'Entreprise', leftX, cursorY, 17, true);
    drawText(invoice.number ? `Facture #${invoice.number}` : 'Facture', rightX - 170, cursorY, 15, true);
    cursorY -= 18;
    drawText(`Date: ${new Date(invoice.issueDate).toLocaleDateString('fr-FR')}`, rightX - 170, cursorY, 10, false, mutedColor);
    cursorY -= 26;
    page.drawLine({ start: { x: leftX, y: cursorY }, end: { x: rightX, y: cursorY }, thickness: 0.7, color: lineColor });
    cursorY -= 24;

    // Émetteur / Client - dessiner ligne par ligne pour un alignement correct
    // Construire la ligne des mentions légales (forme juridique, capital, RCS, SIRET)
    const legalMentions: string[] = [];
    if (invoice.company?.legalForm) {
      let mention = invoice.company.legalForm;
      if (invoice.company.shareCapital) {
        mention += ` au capital de ${Number(invoice.company.shareCapital).toLocaleString('fr-FR')} €`;
      }
      legalMentions.push(mention);
    }
    if (invoice.company?.rcsCity) {
      legalMentions.push(`RCS ${invoice.company.rcsCity}`);
    }
    if (invoice.company?.siret) {
      legalMentions.push(`SIRET ${invoice.company.siret}`);
    }
    const legalLine = legalMentions.length > 0 ? legalMentions.join(' - ') : '';

    const companyLines = [
      invoice.company?.name,
      invoice.company?.address,
      `${invoice.company?.postalCode || ''} ${invoice.company?.city || ''}`.trim(),
      invoice.company?.country || 'France',
      invoice.company?.email,
      invoice.company?.vatNumber ? `TVA: ${invoice.company.vatNumber}` : '',
      legalLine, // Nouvelle ligne des mentions légales
    ].filter(Boolean) as string[];

    const client = invoice.client as Client;
    const clientLines = [
      client?.name,
      client?.address,
      `${client?.postalCode || ''} ${client?.city || ''}`.trim(),
      client?.country || 'France',
    ].filter(Boolean) as string[];

    const blockYStart = cursorY;
    const lineHeight = 14;
    const clientBlockX = rightX - 200;

    // Titres des blocs - alignés verticalement
    drawText('Émetteur', leftX, blockYStart, 10, true, mutedColor);
    drawText('Client', clientBlockX, blockYStart, 10, true, mutedColor);

    // Contenu de l'émetteur - ligne par ligne
    let emitterY = blockYStart - 16;
    companyLines.forEach((line) => {
      drawText(line, leftX, emitterY, 11);
      emitterY -= lineHeight;
    });

    // Contenu du client - ligne par ligne, même point de départ vertical
    let clientY = blockYStart - 16;
    clientLines.forEach((line) => {
      drawText(line, clientBlockX, clientY, 11);
      clientY -= lineHeight;
    });

    // Calculer le bas du bloc le plus long + espacement augmenté
    const emitterBlockHeight = companyLines.length * lineHeight + 16;
    const clientBlockHeight = clientLines.length * lineHeight + 16;
    const maxBlockHeight = Math.max(emitterBlockHeight, clientBlockHeight);
    const spacingAfterBlocks = 70; // Espacement minimum de 70px entre en-tête et tableau
    cursorY = blockYStart - maxBlockHeight - spacingAfterBlocks;

    // Tableau des lignes
    const lines = (invoice.lines || []).slice().sort((a, b) => (a.lineOrder || 0) - (b.lineOrder || 0));
    const rowHeight = 20;
    const textOffsetY = 5; // Offset pour centrer le texte dans la ligne

    // Header background
    page.drawRectangle({
      x: leftX,
      y: cursorY - rowHeight + textOffsetY,
      width: rightX - leftX,
      height: rowHeight,
      color: headerBg,
      opacity: 1,
    });
    drawText('Description', colDesc, cursorY, 10, true, mutedColor);
    drawText('Qté', colQty, cursorY, 10, true, mutedColor);
    drawText('PU HT', colUnit, cursorY, 10, true, mutedColor);
    drawText('TVA %', colVat, cursorY, 10, true, mutedColor);
    drawText('Total HT', colTotal, cursorY, 10, true, mutedColor);
    cursorY -= rowHeight - textOffsetY;
    // Trait sous l'en-tête
    page.drawLine({ start: { x: leftX, y: cursorY }, end: { x: rightX, y: cursorY }, thickness: 0.5, color: lineColor });
    cursorY -= 15; // Espacement avant la première ligne de données

    lines.forEach((line) => {
      if (cursorY < margin + 180) {
        // Nouvelle page si pas assez de place (simple gestion)
        cursorY = page.getHeight() - margin * 2;
      }
      drawText(this.escapeNull(line.label), colDesc, cursorY, 11, true);
      drawText(String(line.quantity ?? ''), colQty, cursorY, 10);
      drawText(this.formatAmount(line.unitPriceHT), colUnit, cursorY, 10);
      drawText(this.formatAmount(line.vatRate), colVat, cursorY, 10);
      drawText(this.formatAmount(line.amountHT), colTotal, cursorY, 10);
      cursorY -= rowHeight;
    });
    // Trait final sous le tableau
    page.drawLine({ start: { x: leftX, y: cursorY + rowHeight - textOffsetY }, end: { x: rightX, y: cursorY + rowHeight - textOffsetY }, thickness: 0.5, color: lineColor });

    cursorY -= 14;

    // Totaux (encart à droite, sous le tableau)
    const totalsWidth = 200;
    const totalsX = rightX - totalsWidth;
    const totalsHeight = 70;
    const totalsYBottom = cursorY - totalsHeight;
    page.drawRectangle({
      x: totalsX,
      y: totalsYBottom,
      width: totalsWidth,
      height: totalsHeight,
      color: totalsBg,
      opacity: 1,
    });
    let totalsY = totalsYBottom + totalsHeight - 18;
    drawText('Total HT', totalsX + 12, totalsY, 11, true); drawText(this.formatAmountWithCurrency(invoice.totalHT), totalsX + totalsWidth - 80, totalsY, 11, true);
    totalsY -= 16;
    drawText(`TVA (${this.computeAverageVat(lines)}%)`, totalsX + 12, totalsY, 10, false, mutedColor);
    drawText(this.formatAmountWithCurrency(invoice.totalTVA), totalsX + totalsWidth - 80, totalsY, 10, false, mutedColor);
    totalsY -= 16;
    page.drawLine({ start: { x: totalsX + 10, y: totalsY }, end: { x: totalsX + totalsWidth - 10, y: totalsY }, thickness: 0.5, color: lineColor });
    totalsY -= 12;
    drawText('Total TTC', totalsX + 12, totalsY, 12, true);
    drawText(this.formatAmountWithCurrency(invoice.totalTTC), totalsX + totalsWidth - 80, totalsY, 12, true);
    cursorY = totalsYBottom - 24;

    // Paiement / IBAN (bloc sobre) - dessiner ligne par ligne
    const account = invoice.account as Account;
    const paymentLines = [
      account?.bankName ? `Banque: ${account.bankName}` : '',
      account?.iban ? `IBAN: ${account.iban}` : '',
      account?.bic ? `BIC: ${account.bic}` : '',
      invoice.dueDate ? `Échéance: ${new Date(invoice.dueDate).toLocaleDateString('fr-FR')}` : '',
      account?.paymentTermsText || '',
    ].filter(Boolean) as string[];

    drawText('Informations de paiement', leftX, cursorY, 11, true);
    let paymentY = cursorY - 14;
    paymentLines.forEach((line) => {
      drawText(line, leftX, paymentY, 10, false, mutedColor);
      paymentY -= 12;
    });
    cursorY = paymentY - 10;

    // Footer avec mentions de pénalités de retard
    if (account?.penaltyText) {
      // Ligne de séparation avant le footer
      const footerY = margin + 30;
      page.drawLine({
        start: { x: leftX, y: footerY + 15 },
        end: { x: rightX, y: footerY + 15 },
        thickness: 0.3,
        color: lineColor,
      });
      // Texte des pénalités (taille réduite, centré en bas de page)
      const penaltyTextLines = this.wrapText(account.penaltyText, 100); // Wrap long text
      let penaltyY = footerY;
      penaltyTextLines.forEach((line) => {
        drawText(line, leftX, penaltyY, 8, false, mutedColor);
        penaltyY -= 10;
      });
    }

    const pdfBytes = await doc.save();
    return Buffer.from(pdfBytes);
  }

  private escapeNull(text: string | null | undefined): string {
    return text ?? '';
  }

  /**
   * Découpe un texte long en plusieurs lignes pour l'affichage dans le PDF
   * @param text Texte à découper
   * @param maxChars Nombre maximum de caractères par ligne
   */
  private wrapText(text: string, maxChars: number): string[] {
    if (!text) return [];
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    words.forEach((word) => {
      if ((currentLine + ' ' + word).trim().length <= maxChars) {
        currentLine = (currentLine + ' ' + word).trim();
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    });
    if (currentLine) lines.push(currentLine);

    return lines;
  }

  private computeAverageVat(lines: InvoiceLine[]): string {
    if (!lines.length) return '0';
    const avg = lines.reduce((s, l) => s + Number(l.vatRate || 0), 0) / lines.length;
    return avg.toFixed(0);
  }

  /**
   * Génère le XML Factur-X (Profil BASIC) conforme EN 16931
   */
  generateFacturXXML(invoice: Invoice): string {
    const account = invoice.account as Account;
    const company = invoice.company as Company;
    const client = invoice.client as Client;
    const lines = (invoice.lines || []).slice().sort((a, b) => (a.lineOrder || 0) - (b.lineOrder || 0));

    const taxSummary = new Map<number, { basis: number; tax: number }>();
    lines.forEach((line) => {
      const rate = Number(line.vatRate) || 0;
      const basis = Number(line.amountHT) || 0;
      const tax = Number(line.amountTVA) || 0;
      const current = taxSummary.get(rate) || { basis: 0, tax: 0 };
      taxSummary.set(rate, {
        basis: current.basis + basis,
        tax: current.tax + tax,
      });
    });

    const root = create({ version: '1.0', encoding: 'UTF-8' })
      .ele('rsm:CrossIndustryInvoice', {
        'xmlns:rsm': 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
        'xmlns:ram': 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
        'xmlns:qdt': 'urn:un:unece:uncefact:data:standard:QualifiedDataType:100',
        'xmlns:udt': 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100',
      })
      .ele('rsm:ExchangedDocumentContext')
      .ele('ram:GuidelineSpecifiedDocumentContextParameter')
      .ele('ram:ID')
      .txt(FACTURX_PROFILE_ID)
      .up()
      .up()
      .up()
      .ele('rsm:ExchangedDocument')
      .ele('ram:ID')
      .txt(invoice.number || invoice.id)
      .up()
      .ele('ram:TypeCode')
      .txt('380')
      .up()
      .ele('ram:IssueDateTime')
      .ele('udt:DateTimeString', { format: '102' })
      .txt(this.formatDateISO(invoice.issueDate))
      .up()
      .up()
      .up();

    const transaction = root.ele('rsm:SupplyChainTradeTransaction');

    // Lignes de facture
    lines.forEach((line, index) => {
      const lineItem = transaction.ele('ram:IncludedSupplyChainTradeLineItem');
      lineItem
        .ele('ram:AssociatedDocumentLineDocument')
        .ele('ram:LineID')
        .txt(String(line.lineOrder || index + 1))
        .up()
        .up();

      const product = lineItem.ele('ram:SpecifiedTradeProduct');
      product.ele('ram:Name').txt(line.label || '').up();
      if (line.description) {
        product.ele('ram:Description').txt(line.description).up();
      }
      product.up();

      lineItem
        .ele('ram:SpecifiedLineTradeAgreement')
        .ele('ram:NetPriceProductTradePrice')
        .ele('ram:ChargeAmount')
        .txt(this.formatAmount(line.unitPriceHT))
        .up()
        .up()
        .up();

      lineItem
        .ele('ram:SpecifiedLineTradeDelivery')
        .ele('ram:BilledQuantity', { unitCode: this.mapUnitCode(line.unit) })
        .txt(this.formatQuantity(line.quantity))
        .up()
        .up();

      lineItem
        .ele('ram:SpecifiedLineTradeSettlement')
        .ele('ram:ApplicableTradeTax')
        .ele('ram:TypeCode')
        .txt('VAT')
        .up()
        .ele('ram:CategoryCode')
        .txt('S')
        .up()
        .ele('ram:RateApplicablePercent')
        .txt(this.formatAmount(line.vatRate))
        .up()
        .up()
        .ele('ram:SpecifiedTradeSettlementLineMonetarySummation')
        .ele('ram:LineTotalAmount')
        .txt(this.formatAmount(line.amountHT))
        .up()
        .up()
        .up();
    });

    // Vendeur / Acheteur
    const headerAgreement = transaction.ele('ram:ApplicableHeaderTradeAgreement');
    const seller = headerAgreement.ele('ram:SellerTradeParty');
    seller.ele('ram:Name').txt(company.name || '').up();
    const sellerAddress = seller.ele('ram:PostalTradeAddress');
    if (company.postalCode) {
      sellerAddress.ele('ram:PostcodeCode').txt(company.postalCode).up();
    }
    if (company.address) {
      sellerAddress.ele('ram:LineOne').txt(company.address).up();
    }
    if (company.city) {
      sellerAddress.ele('ram:CityName').txt(company.city).up();
    }
    sellerAddress.ele('ram:CountryID').txt(this.mapCountryCode(company.country)).up();
    sellerAddress.up();
    if (company.vatNumber) {
      seller
        .ele('ram:SpecifiedTaxRegistration')
        .ele('ram:ID', { schemeID: 'VA' })
        .txt(company.vatNumber)
        .up()
        .up();
    }
    // Note: Le SIRET du vendeur n'est pas inclus dans SpecifiedTaxRegistration
    // car seul le schemeID 'VA' (TVA) est supporté dans le profil BASIC Factur-X
    seller.up();

    const buyer = headerAgreement.ele('ram:BuyerTradeParty');
    buyer.ele('ram:Name').txt(client.name || '').up();
    const buyerAddress = buyer.ele('ram:PostalTradeAddress');
    if (client.postalCode) {
      buyerAddress.ele('ram:PostcodeCode').txt(client.postalCode).up();
    }
    if (client.address) {
      buyerAddress.ele('ram:LineOne').txt(client.address).up();
    }
    if (client.city) {
      buyerAddress.ele('ram:CityName').txt(client.city).up();
    }
    buyerAddress.ele('ram:CountryID').txt(this.mapCountryCode(client.country)).up();
    buyerAddress.up();
    // Note: Le SIRET du client n'est pas inclus dans SpecifiedTaxRegistration 
    // car le schemeID requis n'est pas supporté dans le profil BASIC Factur-X
    // Le numéro de TVA intracommunautaire du client serait inclus ici s'il était disponible
    buyer.up();
    headerAgreement.up();

    // Livraison (obligatoire dans le schéma, même vide)
    const delivery = transaction.ele('ram:ApplicableHeaderTradeDelivery');
    // Date de livraison (optionnel, utilisons la date de facture par défaut)
    delivery
      .ele('ram:ActualDeliverySupplyChainEvent')
      .ele('ram:OccurrenceDateTime')
      .ele('udt:DateTimeString', { format: '102' })
      .txt(this.formatDateISO(invoice.issueDate))
      .up()
      .up()
      .up();
    delivery.up();

    // Règlement
    const settlement = transaction.ele('ram:ApplicableHeaderTradeSettlement');
    settlement.ele('ram:InvoiceCurrencyCode').txt('EUR').up();

    // Ordre XSD: SpecifiedTradeSettlementPaymentMeans avant ApplicableTradeTax
    // Note: Dans le profil BASIC, seul IBAN est autorisé (pas de BIC/PayeeSpecifiedCreditorFinancialInstitution)
    if (account.iban) {
      const paymentMeans = settlement.ele('ram:SpecifiedTradeSettlementPaymentMeans');
      paymentMeans.ele('ram:TypeCode').txt('58').up();
      paymentMeans
        .ele('ram:PayeePartyCreditorFinancialAccount')
        .ele('ram:IBANID')
        .txt(account.iban.replace(/\s/g, ''))
        .up()
        .up();
      paymentMeans.up();
    }

    // ApplicableTradeTax
    taxSummary.forEach((summary, rate) => {
      settlement
        .ele('ram:ApplicableTradeTax')
        .ele('ram:CalculatedAmount')
        .txt(this.formatAmount(summary.tax))
        .up()
        .ele('ram:TypeCode')
        .txt('VAT')
        .up()
        .ele('ram:BasisAmount')
        .txt(this.formatAmount(summary.basis))
        .up()
        .ele('ram:CategoryCode')
        .txt('S')
        .up()
        .ele('ram:RateApplicablePercent')
        .txt(this.formatAmount(rate))
        .up()
        .up();
    });

    // SpecifiedTradePaymentTerms (après ApplicableTradeTax selon XSD)
    const paymentTerms = client.paymentTerms || account.paymentTermsText;
    if (paymentTerms) {
      settlement.ele('ram:SpecifiedTradePaymentTerms').ele('ram:Description').txt(paymentTerms).up().up();
    }

    // SpecifiedTradeSettlementHeaderMonetarySummation (dernier élément)
    settlement
      .ele('ram:SpecifiedTradeSettlementHeaderMonetarySummation')
      .ele('ram:LineTotalAmount')
      .txt(this.formatAmount(invoice.totalHT))
      .up()
      .ele('ram:TaxBasisTotalAmount')
      .txt(this.formatAmount(invoice.totalHT))
      .up()
      .ele('ram:TaxTotalAmount', { currencyID: 'EUR' })
      .txt(this.formatAmount(invoice.totalTVA))
      .up()
      .ele('ram:GrandTotalAmount')
      .txt(this.formatAmount(invoice.totalTTC))
      .up()
      .ele('ram:DuePayableAmount')
      .txt(this.formatAmount(invoice.totalTTC))
      .up()
      .up();

    settlement.up();
    transaction.up();

    return root.end({ prettyPrint: true });
  }

  /**
   * Formate une date au format ISO 8601 (YYYYMMDD)
   */
  private formatDateISO(date: Date | string): string {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private formatAmount(value: number | string | null | undefined): string {
    const amount = Number(value || 0);
    return amount.toFixed(2);
  }

  private formatAmountWithCurrency(value: number | string | null | undefined): string {
    const amount = Number(value || 0);
    return `${amount.toFixed(2)} \u20AC`; // \u20AC = symbole €
  }

  private formatQuantity(value: number | string | null | undefined): string {
    const qty = Number(value || 0);
    return qty.toFixed(3).replace(/\.?0+$/, '');
  }

  private mapCountryCode(value?: string | null): string {
    if (!value) return 'FR';
    const normalized = value.trim().toUpperCase();
    return normalized.length === 2 ? normalized : 'FR';
  }

  private mapUnitCode(value?: string | null): string {
    if (!value) return 'C62';
    const normalized = value.trim().toLowerCase();
    if (normalized.startsWith('h')) return 'HUR';
    if (normalized.startsWith('kg')) return 'KGM';
    if (normalized.startsWith('m2') || normalized.startsWith('m²')) return 'MTK';
    if (normalized.startsWith('m')) return 'MTR';
    return 'C62';
  }

  /**
   * Convertit un PDF en PDF/A-3b conforme avec Ghostscript
   * @param inputPath Chemin du PDF source (avec XML embarqué)
   * @param outputPath Chemin du PDF/A-3 de sortie
   * @param xmlContent Le contenu XML Factur-X à ré-embarquer après conversion
   */
  private async convertToPdfA3(inputPath: string, outputPath: string, xmlContent: string): Promise<void> {
    const pdfaDefPath = path.join(path.dirname(inputPath), 'PDFA_def.ps');
    // Utiliser le profil ICC sRGB intégré à Ghostscript (pas le fichier externe)
    const iccPath = '/usr/share/ghostscript/iccprofiles/srgb.icc';
    
    // Fichier de définition PDF/A-3 avec OutputIntent sRGB
    const pdfaDef = `%!PS-Adobe-3.0
% PDF/A-3b Output Intent with Ghostscript internal sRGB profile

[ /ICCProfile (${iccPath})
  /OutputCondition (sRGB)
  /OutputConditionIdentifier (sRGB IEC61966-2.1)
  /RegistryName (http://www.color.org)
  /Info (sRGB IEC61966-2.1)
  /OutputIntentSubtype /GTS_PDFA1
  /OUTPUTINTENT pdfmark

[ /Title (Factur-X Invoice)
  /Author (Invoice-2026)
  /Creator (Invoice-2026 Factur-X Generator)
  /DOCINFO pdfmark
`;
    
    await fs.writeFile(pdfaDefPath, pdfaDef);
    
    // Commande Ghostscript pour PDF/A-3b (sans les options -sDefaultRGBProfile/-sOutputICCProfile qui causent des erreurs)
    const gsCommand = [
      'gs',
      '-dPDFA=3',
      '-dBATCH',
      '-dNOPAUSE',
      '-dNOOUTERSAVE',
      '-sDEVICE=pdfwrite',
      '-dPDFACompatibilityPolicy=1',
      // Assure l'intégrité des polices (évite des substitutions/encodages erronés)
      '-dEmbedAllFonts=true',
      '-dSubsetFonts=false',
      `-sFONTPATH=/usr/share/fonts`,
      '-sColorConversionStrategy=RGB',
      '-dAutoRotatePages=/None',
      '-dCompressFonts=true',
      '-dEmbedAllFonts=true',
      `-sOutputFile=${outputPath}`,
      pdfaDefPath,
      inputPath,
    ].join(' ');

    this.logger.log(`Exécution Ghostscript pour PDF/A-3`);
    
    try {
      const { stderr, stdout } = await execAsync(gsCommand, { timeout: 60000 });
      if (stdout) {
        this.logger.debug(`Ghostscript: ${stdout}`);
      }
      if (stderr && !stderr.includes('GPL Ghostscript')) {
        this.logger.warn(`Ghostscript warnings: ${stderr}`);
      }
      
      // Supprimer le fichier de définition temporaire
      await fs.unlink(pdfaDefPath).catch(() => {});
      
      // Ré-attacher le XML Factur-X au PDF converti (Ghostscript le supprime)
      // preserveOutputIntent=true pour ne pas écraser l'OutputIntent créé par Ghostscript
      const convertedPdf = await fs.readFile(outputPath);
      const finalPdf = await this.attachFacturXXmlToPdf(convertedPdf, xmlContent, true);
      await fs.writeFile(outputPath, finalPdf);
      
      this.logger.log(`PDF/A-3 conforme généré avec Ghostscript`);
      
    } catch (error) {
      this.logger.error(`Erreur Ghostscript: ${error.message}`);
      // Supprimer le fichier temporaire en cas d'erreur
      await fs.unlink(pdfaDefPath).catch(() => {});
      throw error;
    }
  }

  private buildFacturXXmpMetadata(): string {
    const now = new Date().toISOString();
    return `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <!-- PDF/A-3 identification -->
    <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <pdfaid:part>3</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
    </rdf:Description>
    <!-- XMP Basic -->
    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
      <xmp:CreateDate>${now}</xmp:CreateDate>
      <xmp:ModifyDate>${now}</xmp:ModifyDate>
      <xmp:CreatorTool>Invoice-2026 Factur-X Generator</xmp:CreatorTool>
    </rdf:Description>
    <!-- Dublin Core -->
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:format>application/pdf</dc:format>
    </rdf:Description>
    <!-- PDF/A Extension Schema (required for Factur-X properties) -->
    <rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
      <pdfaExtension:schemas>
        <rdf:Bag>
          <rdf:li rdf:parseType="Resource">
            <pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
            <pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
            <pdfaSchema:prefix>fx</pdfaSchema:prefix>
            <pdfaSchema:property>
              <rdf:Seq>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>DocumentFileName</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>external</pdfaProperty:category>
                  <pdfaProperty:description>Name of the embedded XML invoice file</pdfaProperty:description>
                </rdf:li>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>DocumentType</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>external</pdfaProperty:category>
                  <pdfaProperty:description>INVOICE</pdfaProperty:description>
                </rdf:li>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>Version</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>external</pdfaProperty:category>
                  <pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description>
                </rdf:li>
                <rdf:li rdf:parseType="Resource">
                  <pdfaProperty:name>ConformanceLevel</pdfaProperty:name>
                  <pdfaProperty:valueType>Text</pdfaProperty:valueType>
                  <pdfaProperty:category>external</pdfaProperty:category>
                  <pdfaProperty:description>The conformance level of the embedded XML</pdfaProperty:description>
                </rdf:li>
              </rdf:Seq>
            </pdfaSchema:property>
          </rdf:li>
        </rdf:Bag>
      </pdfaExtension:schemas>
    </rdf:Description>
    <!-- Factur-X properties -->
    <rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#">
      <fx:DocumentType>INVOICE</fx:DocumentType>
      <fx:DocumentFileName>${FACTURX_XML_FILENAME}</fx:DocumentFileName>
      <fx:Version>1.0</fx:Version>
      <fx:ConformanceLevel>BASIC</fx:ConformanceLevel>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
  }

  private async attachFacturXXmlToPdf(
    pdfBuffer: Buffer | Uint8Array,
    xmlContent: string,
    preserveOutputIntent = false,
  ): Promise<Buffer> {
    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // Ajout du fichier XML embedded + AFRelationship pour PDF/A-3
    const xmlBytes = Buffer.from(xmlContent, 'utf8');
    const now = new Date();
    const modDateStr = `D:${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    
    // Stream du fichier embarqué avec type MIME correct
    // Note: En PDF, le type MIME doit être un nom PDF, pas une chaîne avec /
    const embeddedFile = pdfDoc.context.flateStream(xmlBytes, {
      Type: PDFName.of('EmbeddedFile'),
      Subtype: PDFName.of('text/xml'),
      Params: pdfDoc.context.obj({
        Size: xmlBytes.length,
        ModDate: PDFString.of(modDateStr),
      }),
    });
    const embeddedFileRef = pdfDoc.context.register(embeddedFile);

    // FileSpec avec AFRelationship obligatoire pour PDF/A-3
    const fileSpec = pdfDoc.context.obj({
      Type: PDFName.of('Filespec'),
      F: PDFString.of(FACTURX_XML_FILENAME),
      UF: PDFString.of(FACTURX_XML_FILENAME),
      Subtype: PDFName.of('text/xml'),
      AFRelationship: PDFName.of('Data'),
      Desc: PDFString.of('Factur-X electronic invoice data'),
      EF: pdfDoc.context.obj({
        F: embeddedFileRef,
        UF: embeddedFileRef,
      }),
    });
    const fileSpecRef = pdfDoc.context.register(fileSpec);

    // Name tree pour les fichiers embarqués
    const embeddedFilesNameTree = pdfDoc.context.obj({
      Names: [PDFString.of(FACTURX_XML_FILENAME), fileSpecRef],
    });
    const names = pdfDoc.context.obj({
      EmbeddedFiles: embeddedFilesNameTree,
    });
    pdfDoc.catalog.set(PDFName.of('Names'), names);
    
    // AF array au niveau du catalogue (association au document entier)
    pdfDoc.catalog.set(PDFName.of('AF'), pdfDoc.context.obj([fileSpecRef]));

    // Métadonnées XMP PDF/A-3 + Factur-X (toujours réinjectées pour garantir la présence des champs obligatoires)
    const xmp = this.buildFacturXXmpMetadata();
    const metadataStream = pdfDoc.context.stream(xmp, {
      Type: PDFName.of('Metadata'),
      Subtype: PDFName.of('XML'),
    });
    const metadataRef = pdfDoc.context.register(metadataStream);
    pdfDoc.catalog.set(PDFName.of('Metadata'), metadataRef);

    // S'assurer qu'un OutputIntent sRGB est présent (nécessaire pour DeviceRGB et transparence)
    await this.ensureSrgbOutputIntent(pdfDoc, preserveOutputIntent);

    // Forcer une entrée Resources explicite sur chaque page (certaines validations PDF/A exigent
    // que la ressource ne soit pas seulement héritée)
    this.ensureExplicitPageResources(pdfDoc);
    // Appliquer aussi les Resources au niveau des streams de contenu référencés par la page
    // (certains validateurs PDF/A sont stricts sur la présence de Resources dans le stream lui-même)
    this.ensureContentStreamsResources(pdfDoc);

    return Buffer.from(await pdfDoc.save({ useObjectStreams: false }));
  }

  /**
   * Garantit la présence d'un OutputIntent sRGB pour satisfaire PDF/A-3
   * et éviter les erreurs liées à DeviceRGB / transparence.
   * Si un OutputIntent existe déjà (ex: ajouté par Ghostscript), on le conserve.
   */
  private async ensureSrgbOutputIntent(pdfDoc: PDFDocument, preserveExisting = false): Promise<void> {
    const catalog = pdfDoc.catalog;
    const existingOutputIntents = catalog.get(PDFName.of('OutputIntents'));
    if (preserveExisting && existingOutputIntents) {
      return;
    }

    if (existingOutputIntents) {
      return;
    }

    const iccCandidatePaths = [
      '/usr/share/ghostscript/iccprofiles/srgb.icc',
      '/usr/share/color/icc/srgb.icc',
      '/usr/share/color/icc/colord/sRGB.icc',
    ];

    let iccBuffer: Buffer | null = null;
    for (const iccPath of iccCandidatePaths) {
      try {
        iccBuffer = await fs.readFile(iccPath);
        break;
      } catch (err) {
        // continue searching other paths
      }
    }

    if (!iccBuffer) {
      this.logger.warn('Profil ICC sRGB introuvable, impossible d’ajouter l’OutputIntent.');
      return;
    }

    const iccStream = pdfDoc.context.flateStream(iccBuffer, {
      N: 3,
      Alternate: PDFName.of('DeviceRGB'),
    });
    const iccRef = pdfDoc.context.register(iccStream);

    const outputIntent = pdfDoc.context.obj({
      Type: PDFName.of('OutputIntent'),
      S: PDFName.of('GTS_PDFA1'),
      OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'),
      OutputCondition: PDFString.of('sRGB IEC61966-2.1'),
      DestOutputProfile: iccRef,
      Info: PDFString.of('sRGB IEC61966-2.1'),
    });
    const outputIntentRef = pdfDoc.context.register(outputIntent);
    catalog.set(PDFName.of('OutputIntents'), pdfDoc.context.obj([outputIntentRef]));
  }

  /**
   * Ajoute un dictionnaire Resources explicite sur chaque page si absent.
   * Certaines toolchains (et le validateur PDF/A) exigent que les ressources
   * ne soient pas uniquement héritées du parent.
   */
  private ensureExplicitPageResources(pdfDoc: PDFDocument): void {
    const pages = pdfDoc.getPages();
    for (const page of pages) {
      const pageNode = page.node;
      const existingRes = this.lookupDict(pageNode.get(PDFName.of('Resources')), pdfDoc);
      const inheritedRes = this.getInheritedResources(pageNode, pdfDoc);

      // On copie pour écrire une référence explicite sur la page,
      // en préservant les entrées existantes et héritées.
      const sourceRes = existingRes || inheritedRes;
      const mergedRes = sourceRes ? this.cloneDict(sourceRes, pdfDoc) : pdfDoc.context.obj({});
      pageNode.set(PDFName.of('Resources'), mergedRes);
    }
  }

  /**
   * Recherche une ressource Resources dans les parents d'une page.
   */
  private getInheritedResources(pageNode: PDFDict, pdfDoc: PDFDocument): PDFDict | undefined {
    let cursor: PDFDict | undefined = pageNode;
    while (cursor) {
      const res = this.lookupDict(cursor.get(PDFName.of('Resources')), pdfDoc);
      if (res) return res;
      const parentRef = cursor.get(PDFName.of('Parent'));
      if (!parentRef) break;
      const parent = pdfDoc.context.lookup(parentRef);
      cursor = parent instanceof PDFDict ? parent : undefined;
    }
    return undefined;
  }

  private lookupDict(value: any, pdfDoc: PDFDocument): PDFDict | undefined {
    if (!value) return undefined;
    const dict = pdfDoc.context.lookup(value);
    return dict instanceof PDFDict ? dict : undefined;
  }

  private cloneDict(dict: PDFDict, pdfDoc: PDFDocument): PDFDict {
    const clone = pdfDoc.context.obj({});
    dict.entries().forEach(([key, val]) => {
      clone.set(key, val);
    });
    return clone;
  }

  /**
   * Associe explicitement le dictionnaire Resources aux streams de contenu des pages.
   * Utile pour des validateurs PDF/A stricts qui exigent /Resources dans le dictionnaire du stream.
   */
  private ensureContentStreamsResources(pdfDoc: PDFDocument): void {
    const pages = pdfDoc.getPages();
    for (const page of pages) {
      const resources = page.node.get(PDFName.of('Resources'));
      if (!resources) continue;
      const contents = page.node.get(PDFName.of('Contents'));
      const contentRefs = Array.isArray(contents)
        ? contents
        : contents
        ? [contents]
        : [];
      for (const cref of contentRefs) {
        const stream = pdfDoc.context.lookup(cref);
        const isStream = stream instanceof PDFStream || stream instanceof PDFRawStream;
        if (!isStream) continue;
        const dict = (stream as PDFStream | PDFRawStream).dict;
        if (!dict.get(PDFName.of('Resources'))) {
          dict.set(PDFName.of('Resources'), resources);
        }
      }
    }
  }
}
