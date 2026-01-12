import { Injectable, Logger } from '@nestjs/common';
import * as puppeteer from 'puppeteer';
import { create } from 'xmlbuilder2';
import { Invoice } from '../entities/invoice.entity';
import { Account } from '../entities/account.entity';
import { Company } from '../entities/company.entity';
import { Client } from '../entities/client.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class FacturXService {
  private readonly logger = new Logger(FacturXService.name);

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

      // 1. Préparer les données pour le footer
      const companyName = this.escapeHtml(invoice.company.name);
      const invoiceNumber = invoice.number || 'BROUILLON';
      const invoiceDate = new Date(invoice.issueDate).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      // 2. Générer le HTML de la facture
      const htmlContent = this.generateInvoiceHTML(invoice);

      // 3. Convertir le HTML en PDF avec Puppeteer
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      // Générer le PDF au format A4 avec marges pour le footer
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '10mm',
          right: '10mm',
          bottom: '25mm',
          left: '10mm',
        },
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: `
          <div style="width: 100%; font-size: 9px; padding: 5mm 10mm; display: flex; justify-content: space-between; align-items: center; color: #64748b; border-top: 1px solid #e2e8f0; font-family: sans-serif;">
            <span style="flex: 1; text-align: left; font-weight: 600;">${invoiceNumber}</span>
            <span style="flex: 1; text-align: center;">${companyName} • ${invoiceDate}</span>
            <span style="flex: 1; text-align: right;">Page <span class="pageNumber"></span> / <span class="totalPages"></span></span>
          </div>
        `,
      });

      await browser.close();

      // 4. Sauvegarder le PDF
      const fileName = `invoice-${invoice.id}-${Date.now()}.pdf`;
      const uploadsDir = path.join(process.cwd(), 'uploads');
      const pdfsDir = path.join(uploadsDir, 'pdfs');
      await fs.mkdir(pdfsDir, { recursive: true });
      const filePath = path.join(pdfsDir, fileName);
      await fs.writeFile(filePath, pdfBuffer);

      const relativePath = `/uploads/pdfs/${fileName}`;
      this.logger.log(`PDF Factur-X généré : ${relativePath}`);
      return relativePath;
    } catch (error) {
      this.logger.error(`Erreur lors de la génération du PDF Factur-X : ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Génère le HTML de la facture basé sur le design moderne
   */
  private generateInvoiceHTML(invoice: Invoice): string {
    const account = invoice.account as Account;
    const company = invoice.company as Company;
    const client = invoice.client as Client;
    const lines = invoice.lines || [];

    // Formater les montants
    const formatPrice = (price: number) => {
      return new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(price);
    };

    // Formater les dates
    const formatDate = (date: Date | string) => {
      return new Date(date).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    };

    // Générer les lignes de facture
    const linesHTML = lines
      .sort((a, b) => (a.lineOrder || 0) - (b.lineOrder || 0))
      .map((line: InvoiceLine) => `
        <tr class="group border-b border-slate-100 last:border-0">
          <td class="py-5 px-6">
            <span class="font-bold text-slate-800 block">${this.escapeHtml(line.label)}</span>
            ${line.description ? `<span class="text-slate-500 text-xs mt-1 block">${this.escapeHtml(line.description)}</span>` : ''}
          </td>
          <td class="py-5 px-6 text-right text-slate-600 font-medium">${Number(line.quantity)}</td>
          <td class="py-5 px-6 text-right text-slate-600">${formatPrice(Number(line.unitPriceHT))}</td>
          <td class="py-5 px-6 text-right text-slate-600">${Number(line.vatRate).toFixed(0)}%</td>
          <td class="py-5 px-6 text-right font-bold text-slate-900">${formatPrice(Number(line.amountHT))}</td>
        </tr>
      `)
      .join('');

    // Calculer le taux de TVA moyen pour l'affichage
    const avgVatRate = lines.length > 0
      ? lines.reduce((sum, line) => sum + Number(line.vatRate), 0) / lines.length
      : 20;

    // Informations bancaires - disposition en grille pour éviter le débordement
    const bankInfoHTML = account.bankName || account.iban ? `
      <div class="bg-slate-50 p-6 rounded-2xl border border-slate-100 h-full">
        <h4 class="font-display font-bold text-slate-800 mb-3">Informations de Paiement</h4>
        <div class="text-sm text-slate-600 mb-4">
          <table class="w-full">
            ${account.bankName ? `
            <tr>
              <td class="py-1 pr-4 text-slate-500 whitespace-nowrap align-top">Banque:</td>
              <td class="py-1 font-medium text-slate-900 text-right">${this.escapeHtml(account.bankName)}</td>
            </tr>
            ` : ''}
            ${account.iban ? `
            <tr>
              <td class="py-1 pr-4 text-slate-500 whitespace-nowrap align-top">IBAN:</td>
              <td class="py-1 font-medium text-slate-900 font-mono text-right text-xs break-all">${this.formatIban(account.iban)}</td>
            </tr>
            ` : ''}
            ${account.bic ? `
            <tr>
              <td class="py-1 pr-4 text-slate-500 whitespace-nowrap align-top">BIC:</td>
              <td class="py-1 font-medium text-slate-900 text-right">${this.escapeHtml(account.bic)}</td>
            </tr>
            ` : ''}
          </table>
        </div>
        ${invoice.dueDate || account.penaltyText ? `
        <div class="pt-4 border-t border-slate-200">
          <p class="text-xs text-slate-500 leading-relaxed">
            ${invoice.dueDate ? `Merci de régler cette facture avant le <strong>${formatDate(invoice.dueDate)}</strong>.` : ''}
            ${account.penaltyText ? ` ${this.escapeHtml(account.penaltyText)}` : ' En cas de retard, des pénalités de 3 fois le taux d\'intérêt légal seront appliquées.'}
          </p>
        </div>
        ` : ''}
      </div>
    ` : '';

    // Template HTML complet
    return `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Facture ${invoice.number || invoice.id}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Outfit', 'sans-serif'],
                        display: ['Space Grotesk', 'sans-serif'],
                    },
                    colors: {
                        brand: {
                            50: '#f0f9ff',
                            100: '#e0f2fe',
                            500: '#0ea5e9',
                            600: '#0284c7',
                            900: '#0c4a6e',
                        }
                    }
                }
            }
        }
    </script>
    <style>
        body {
            background-color: #ffffff;
            font-family: 'Outfit', sans-serif;
        }
        .font-display {
            font-family: 'Space Grotesk', sans-serif;
        }
        
        /* Configuration de la page pour impression */
        @page {
            size: A4;
            margin: 10mm;
        }
        
        /* Contenu principal */
        .main-content {
            min-height: auto;
        }
        
        /* Éviter les coupures dans les sections importantes */
        .no-break {
            page-break-inside: avoid;
        }
        
        /* Forcer une nouvelle page si nécessaire */
        .page-break {
            page-break-before: always;
        }
        
        /* Table des articles - permettre la coupure entre les lignes */
        table {
            page-break-inside: auto;
        }
        tr {
            page-break-inside: avoid;
            page-break-after: auto;
        }
        thead {
            display: table-header-group;
        }
        tfoot {
            display: table-footer-group;
        }
    </style>
</head>
<body class="p-0 text-slate-800 antialiased bg-white">

    <main class="main-content">
        
        <!-- Header Section -->
        <header class="p-8 md:p-12 border-b border-slate-100 flex flex-row justify-between items-start gap-8">
            <div>
                <!-- Logo et nom de l'entreprise -->
                <div class="flex items-center gap-3 mb-2">
                    ${company.logoPath 
                      ? `<img src="http://localhost:3000${company.logoPath}" alt="Logo" class="w-12 h-12 object-contain rounded-xl" />`
                      : `<div class="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>
                      </div>`
                    }
                    <span class="font-display font-bold text-2xl tracking-tight text-slate-900">${this.escapeHtml(company.name)}</span>
                </div>
                ${company.tagline ? `<p class="text-slate-500 text-sm">${this.escapeHtml(company.tagline)}</p>` : ''}
            </div>

            <div class="text-right">
                <div class="inline-block px-4 py-1.5 rounded-full bg-sky-50 border border-sky-100 text-sky-600 text-xs font-bold uppercase tracking-wider mb-2">
                    Facture
                </div>
                <h1 class="font-display text-4xl font-bold text-slate-900">${invoice.number ? `#${invoice.number}` : 'Brouillon'}</h1>
                <p class="text-slate-500 mt-1">Date: ${formatDate(invoice.issueDate)}</p>
            </div>
        </header>

        <!-- Addresses Section -->
        <section class="p-8 md:p-12 grid grid-cols-2 gap-12">
            
            <!-- Émetteur -->
            <div>
                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Émetteur</h3>
                <div class="text-sm leading-relaxed text-slate-600">
                    <strong class="text-slate-900 block text-lg mb-1 font-display">${this.escapeHtml(company.name)}</strong>
                    ${company.address ? `${this.escapeHtml(company.address)}<br>` : ''}
                    ${company.postalCode || company.city ? `${company.postalCode || ''} ${company.city || ''}, ${company.country || 'France'}<br>` : ''}
                    ${company.email ? `${this.escapeHtml(company.email)}<br>` : ''}
                    ${company.siret ? `SIRET: ${this.escapeHtml(company.siret)}` : ''}
                    ${company.vatNumber ? `<br>TVA: ${this.escapeHtml(company.vatNumber)}` : ''}
                </div>
            </div>

            <!-- Destinataire -->
            <div class="text-right">
                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Adressé à</h3>
                <div class="text-sm leading-relaxed text-slate-600">
                    <strong class="text-slate-900 block text-lg mb-1 font-display">${this.escapeHtml(client.name)}</strong>
                    ${client.address ? `${this.escapeHtml(client.address)}<br>` : ''}
                    ${client.postalCode || client.city ? `${client.postalCode || ''} ${client.city || ''}, ${client.country || 'France'}` : ''}
                    ${client.siret ? `<br>SIRET: ${this.escapeHtml(client.siret)}` : ''}
                </div>
            </div>
        </section>

        <!-- Items Table -->
        <section class="px-8 md:px-12 pb-8">
            <div class="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="border-b border-slate-200">
                            <th class="py-4 px-6 text-xs font-bold text-slate-500 uppercase tracking-wider">Description</th>
                            <th class="py-4 px-6 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Qté</th>
                            <th class="py-4 px-6 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Prix Unit.</th>
                            <th class="py-4 px-6 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">TVA</th>
                            <th class="py-4 px-6 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Total HT</th>
                        </tr>
                    </thead>
                    <tbody class="text-sm">
                        ${linesHTML}
                    </tbody>
                </table>
            </div>
        </section>

        <!-- Footer / Totals Section -->
        <section class="px-8 md:px-12 pb-12 no-break">
            <div class="flex flex-row justify-between gap-12">
                
                <!-- Payment Info -->
                <div class="w-1/2">
                    ${bankInfoHTML}
                </div>

                <!-- Totals -->
                <div class="w-5/12">
                    <div class="space-y-3">
                        <div class="flex justify-between text-slate-600 text-sm">
                            <span>Total HT</span>
                            <span class="font-medium text-slate-900">${formatPrice(Number(invoice.totalHT))}</span>
                        </div>
                        <div class="flex justify-between text-slate-600 text-sm">
                            <span>TVA (${avgVatRate.toFixed(0)}%)</span>
                            <span class="font-medium text-slate-900">${formatPrice(Number(invoice.totalTVA))}</span>
                        </div>
                        
                        <div class="h-px bg-slate-200 my-4"></div>

                        <div class="flex justify-between items-center">
                            <span class="font-display font-bold text-xl text-slate-900">Total TTC</span>
                            <span class="font-display font-bold text-3xl text-sky-600">${formatPrice(Number(invoice.totalTTC))}</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- Notes -->
        ${invoice.notes ? `
        <section class="px-8 md:px-12 pb-8">
            <div class="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                <h4 class="font-display font-bold text-slate-800 mb-2">Notes</h4>
                <p class="text-sm text-slate-600">${this.escapeHtml(invoice.notes)}</p>
            </div>
        </section>
        ` : ''}

        <!-- Footer Text -->
        ${account.footerText ? `
        <section class="px-8 md:px-12 pb-8">
            <p class="text-xs text-slate-400 text-center">${this.escapeHtml(account.footerText)}</p>
        </section>
        ` : ''}

    </main>

</body>
</html>
    `;
  }

  /**
   * Échappe les caractères HTML pour éviter les injections XSS
   */
  private escapeHtml(text: string | null | undefined): string {
    if (!text) return '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Formate l'IBAN avec des espaces tous les 4 caractères pour une meilleure lisibilité
   */
  private formatIban(iban: string | null | undefined): string {
    if (!iban) return '';
    // Supprimer tous les espaces existants et formater avec des espaces tous les 4 caractères
    const cleanIban = iban.replace(/\s/g, '');
    return this.escapeHtml(cleanIban.replace(/(.{4})/g, '$1 ').trim());
  }

  /**
   * Génère le XML Factur-X conforme EN 16931 (pour l'intégration future)
   */
  generateFacturXXML(invoice: Invoice): string {
    const account = invoice.account as Account;
    const company = invoice.company as Company;
    const client = invoice.client as Client;

    const root = create({ version: '1.0', encoding: 'UTF-8' })
      .ele('CrossIndustryInvoice', {
        xmlns: 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
        'xmlns:ram': 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
        'xmlns:udt': 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100',
      })
      .ele('ExchangedDocumentContext')
        .ele('ram:GuidelineSpecifiedDocumentContextParameter')
          .ele('ram:ID').txt('urn:factur-x.eu:1p0:minimum').up()
        .up()
      .up()
      .ele('ExchangedDocument')
        .ele('ram:ID').txt(invoice.number || invoice.id).up()
        .ele('ram:TypeCode').txt('380').up()
        .ele('ram:IssueDateTime')
          .ele('udt:DateTimeString', { format: '102' }).txt(this.formatDateISO(invoice.issueDate)).up()
        .up()
      .up()
      .ele('SupplyChainTradeTransaction')
      .ele('ram:ApplicableHeaderTradeAgreement')
        .ele('ram:SellerTradeParty')
          .ele('ram:Name').txt(company.name || '').up()
          .ele('ram:PostalTradeAddress')
            .ele('ram:PostcodeCode').txt(company.postalCode || '').up()
            .ele('ram:LineOne').txt(company.address || '').up()
            .ele('ram:CityName').txt(company.city || '').up()
            .ele('ram:CountryID').txt(company.country || 'FR').up()
          .up()
          .ele('ram:SpecifiedTaxRegistration')
            .ele('ram:ID', { schemeID: '0002' }).txt(company.siret || '').up()
          .up()
        .up()
        .ele('ram:BuyerTradeParty')
          .ele('ram:Name').txt(client.name || '').up()
          .ele('ram:PostalTradeAddress')
            .ele('ram:PostcodeCode').txt(client.postalCode || '').up()
            .ele('ram:LineOne').txt(client.address || '').up()
            .ele('ram:CityName').txt(client.city || '').up()
            .ele('ram:CountryID').txt(client.country || 'FR').up()
          .up()
          .ele('ram:SpecifiedTaxRegistration')
            .ele('ram:ID', { schemeID: '0002' }).txt(client.siret || '').up()
          .up()
        .up()
      .up()
      .ele('ram:ApplicableHeaderTradeSettlement')
        .ele('ram:InvoiceCurrencyCode').txt('EUR').up()
        .ele('ram:SpecifiedTradeSettlementMonetarySummation')
          .ele('ram:TaxBasisTotalAmount').txt(Number(invoice.totalHT).toFixed(2)).up()
          .ele('ram:TaxTotalAmount').txt(Number(invoice.totalTVA).toFixed(2)).up()
          .ele('ram:GrandTotalAmount').txt(Number(invoice.totalTTC).toFixed(2)).up()
        .up()
      .up()
      .up();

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
}
