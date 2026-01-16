import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as puppeteer from 'puppeteer-core';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Invoice } from '../entities/invoice.entity';
import { InvoiceLine } from '../entities/invoice-line.entity';

/**
 * Service de génération de PDF via Puppeteer + Browserless
 * Utilise un template HTML/CSS pour un rendu professionnel
 */
@Injectable()
export class PdfGeneratorService {
  private readonly logger = new Logger(PdfGeneratorService.name);
  private templateCache: string | null = null;

  constructor(private configService: ConfigService) {}

  /**
   * Génère un PDF à partir du template HTML et des données de facture
   */
  async generateInvoicePdf(invoice: Invoice): Promise<Buffer> {
    const browserlessUrl = this.configService.get<string>('BROWSERLESS_URL') || 'ws://browserless:3000';
    
    this.logger.log(`Connexion à Browserless: ${browserlessUrl}`);
    
    let browser: puppeteer.Browser | null = null;
    
    try {
      // Connexion à Browserless
      browser = await puppeteer.connect({
        browserWSEndpoint: browserlessUrl,
      });

      const page = await browser.newPage();
      
      // Charger le template et injecter les données
      const html = await this.renderTemplate(invoice);
      
      // Définir le contenu HTML
      await page.setContent(html, {
        waitUntil: 'networkidle0',
      });

      // Générer le PDF
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '0',
          right: '0',
          bottom: '0',
          left: '0',
        },
        preferCSSPageSize: true,
      });

      await page.close();
      
      this.logger.log(`PDF généré avec succès pour la facture ${invoice.number || invoice.id}`);
      
      return Buffer.from(pdfBuffer);
    } catch (error) {
      this.logger.error(`Erreur génération PDF: ${error.message}`, error.stack);
      throw error;
    } finally {
      if (browser) {
        browser.disconnect();
      }
    }
  }

  /**
   * Charge et rend le template HTML avec les données de la facture
   */
  private async renderTemplate(invoice: Invoice): Promise<string> {
    // Charger le template (avec cache, mais invalider en dev)
    const isDev = process.env.NODE_ENV === 'development';
    if (!this.templateCache || isDev) {
      // Essayer d'abord le chemin src (mode dev), puis dist (mode prod)
      const possiblePaths = [
        path.join(process.cwd(), 'src', 'factur-x', 'templates', 'invoice.template.html'),
        path.join(process.cwd(), 'dist', 'factur-x', 'templates', 'invoice.template.html'),
        path.join(__dirname, 'templates', 'invoice.template.html'),
      ];
      
      for (const templatePath of possiblePaths) {
        try {
          this.templateCache = await fs.readFile(templatePath, 'utf-8');
          this.logger.log(`Template chargé depuis: ${templatePath}`);
          break;
        } catch {
          // Essayer le prochain chemin
        }
      }
      
      if (!this.templateCache) {
        throw new Error('Template de facture non trouvé');
      }
    }

    let html = this.templateCache;

    // Préparer les données
    const data = this.prepareTemplateData(invoice);

    // IMPORTANT: Traiter d'abord les boucles (qui peuvent contenir des conditionnels)
    html = this.processLoops(html, data);

    // Ensuite traiter les conditionnels (qui peuvent contenir des variables)
    html = this.processConditionals(html, data);

    // Enfin remplacer les variables simples {{variable}}
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string' || typeof value === 'number') {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        html = html.replace(regex, String(value ?? ''));
      }
    }

    // Nettoyer tous les restes de balises template non traitées
    html = this.cleanupTemplateTags(html);

    // Debug: vérifier s'il reste des balises template
    const remainingTags = html.match(/\{\{[^}]+\}\}/g);
    if (remainingTags && remainingTags.length > 0) {
      this.logger.warn(`Balises template non traitées restantes: ${remainingTags.slice(0, 5).join(', ')}`);
    }

    return html;
  }

  /**
   * Prépare les données pour le template
   */
  private prepareTemplateData(invoice: Invoice): Record<string, any> {
    const company = invoice.company;
    const client = invoice.client;
    const account = invoice.account;
    const lines = invoice.lines || [];

    return {
      // Invoice
      invoiceNumber: invoice.number || '',
      invoiceTitle: invoice.notes?.split('\n')[0] || '',
      issueDate: this.formatDate(invoice.issueDate),
      dueDate: this.formatDate(invoice.dueDate),
      notes: invoice.notes || '',
      
      // Company
      companyName: company?.name || '',
      companyTagline: company?.tagline || '',
      companyAddress: company?.address || '',
      companyPostalCode: company?.postalCode || '',
      companyCity: company?.city || '',
      companyCountry: company?.country || 'France',
      companyPhone: company?.phone || '',
      companyEmail: company?.email || '',
      companySiret: company?.siret || '',
      companyVatNumber: company?.vatNumber || '',
      companyLegalForm: company?.legalForm || '',
      companyShareCapital: company?.shareCapital ? this.formatNumber(Number(company.shareCapital)) : '',
      companyRcsCity: company?.rcsCity || '',
      companyLogo: company?.logoPath ? this.getLogoDataUrl(company.logoPath) : '',
      
      // Client
      clientName: client?.name || '',
      clientAddress: client?.address || '',
      clientPostalCode: client?.postalCode || '',
      clientCity: client?.city || '',
      clientCountry: client?.country || 'France',
      clientSiret: client?.siret || '',
      clientEmail: client?.email || '',
      
      // Contact (créateur de la facture)
      contactName: invoice.createdBy ? `${invoice.createdBy.firstName || ''} ${invoice.createdBy.lastName || ''}`.trim() : '',
      contactEmail: invoice.createdBy?.email || '',
      contactPhone: '',
      
      // Payment info (from account)
      bankName: account?.bankName || '',
      iban: account?.iban || '',
      bic: account?.bic || '',
      paymentTermsText: account?.paymentTermsText || '',
      penaltyText: account?.penaltyText || '',
      showPaymentInfo: !!(account?.iban || account?.bic || account?.bankName),
      
      // Totals
      totalHT: this.formatCurrency(invoice.totalHT),
      totalTVA: this.formatCurrency(invoice.totalTVA),
      totalTTC: this.formatCurrency(invoice.totalTTC),
      
      // Lines
      lines: lines.map((line: InvoiceLine) => ({
        label: line.label || '',
        description: line.description || '',
        quantity: this.formatQuantity(line.quantity),
        unitPriceHT: this.formatCurrency(line.unitPriceHT),
        vatRate: this.formatNumber(Number(line.vatRate)),
        amountHT: this.formatCurrency(line.amountHT),
        amountTVA: this.formatCurrency(line.amountTVA),
        amountTTC: this.formatCurrency(line.amountTTC),
      })),
    };
  }

  /**
   * Traite les blocs conditionnels {{#if variable}}...{{/if}}
   * Gère les conditionnels imbriqués en traitant de l'intérieur vers l'extérieur
   */
  private processConditionals(html: string, data: Record<string, any>): string {
    let result = html;
    let previousResult = '';
    let iterations = 0;
    const maxIterations = 20; // Protection contre les boucles infinies

    // Traiter les conditionnels jusqu'à ce qu'il n'y en ait plus
    // On itère pour gérer les conditionnels imbriqués (traitement de l'intérieur vers l'extérieur)
    while (result !== previousResult && iterations < maxIterations) {
      previousResult = result;
      
      // Regex améliorée pour capturer les conditionnels non imbriqués (sans {{#if}} à l'intérieur)
      // On cherche les conditionnels qui ne contiennent pas d'autres {{#if}}
      const ifRegex = /\{\{#if\s+(\w+)\}\}((?:(?!\{\{#if).)*?)\{\{\/if\}\}/gs;
      
      result = result.replace(ifRegex, (match, variable, content) => {
        const value = data[variable];
        // Vérifier si la valeur existe et n'est pas vide/false/0
        if (value !== null && value !== undefined && value !== '' && value !== false && value !== 0) {
          return content;
        }
        return '';
      });
      
      iterations++;
    }

    if (iterations >= maxIterations) {
      this.logger.warn('Nombre maximum d\'itérations atteint pour le traitement des conditionnels');
    }

    return result;
  }

  /**
   * Traite les boucles {{#each array}}...{{/each}}
   */
  private processLoops(html: string, data: Record<string, any>): string {
    const eachRegex = /\{\{#each\s+(\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g;
    
    return html.replace(eachRegex, (match, arrayName, template) => {
      const array = data[arrayName];
      if (!Array.isArray(array)) {
        this.logger.warn(`Variable ${arrayName} n'est pas un tableau`);
        return '';
      }
      
      return array.map((item: any) => {
        let itemHtml = template;
        
        // Remplacer {{this.property}} par les valeurs
        for (const [key, value] of Object.entries(item)) {
          const regex = new RegExp(`\\{\\{this\\.${key}\\}\\}`, 'g');
          itemHtml = itemHtml.replace(regex, String(value ?? ''));
        }
        
        // Traiter les conditionnels imbriqués {{#if this.property}}
        const nestedIfRegex = /\{\{#if\s+this\.(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
        itemHtml = itemHtml.replace(nestedIfRegex, (m, prop, content) => {
          const propValue = item[prop];
          if (propValue !== null && propValue !== undefined && propValue !== '' && propValue !== false && propValue !== 0) {
            return content;
          }
          return '';
        });
        
        return itemHtml;
      }).join('');
    });
  }

  /**
   * Nettoie tous les restes de balises template non traitées
   */
  private cleanupTemplateTags(html: string): string {
    // Supprimer toutes les balises template restantes
    return html
      // Supprimer les conditionnels non fermés ou mal formés
      .replace(/\{\{#if[^}]*\}\}/g, '')
      .replace(/\{\{\/if\}\}/g, '')
      .replace(/\{\{#each[^}]*\}\}/g, '')
      .replace(/\{\{\/each\}\}/g, '')
      // Supprimer les variables non remplacées
      .replace(/\{\{[^}]+\}\}/g, '')
      // Nettoyer les lignes vides multiples
      .replace(/\n\s*\n\s*\n/g, '\n\n');
  }

  /**
   * Formate une date en français
   */
  private formatDate(date: Date | string | null): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  /**
   * Formate un montant en devise
   */
  private formatCurrency(amount: number | string | null): string {
    if (amount === null || amount === undefined) return '0,00';
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return num.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  /**
   * Formate un nombre
   */
  private formatNumber(num: number | null): string {
    if (num === null || num === undefined) return '0';
    return num.toLocaleString('fr-FR');
  }

  /**
   * Formate une quantité (supprime les zéros inutiles)
   */
  private formatQuantity(qty: number | string | null): string {
    if (qty === null || qty === undefined) return '0';
    const num = typeof qty === 'string' ? parseFloat(qty) : qty;
    return num.toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    });
  }

  /**
   * Charge le logo et le convertit en data URL
   */
  private getLogoDataUrl(logoPath: string): string {
    // Pour l'instant, retourne le chemin tel quel
    // En production, on pourrait convertir en base64
    if (logoPath.startsWith('/uploads/')) {
      return `file://${path.join(process.cwd(), logoPath)}`;
    }
    return logoPath;
  }
}
