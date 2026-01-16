import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Readable } from 'stream';

@Injectable()
export class ObjectStorageService {
  private readonly logger = new Logger(ObjectStorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint: string;

  constructor(private configService: ConfigService) {
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID') || '';
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || '';
    this.region = this.configService.get<string>('STORAGE_REGION') || 'fr-par';
    this.endpoint = this.configService.get<string>('STORAGE_ENDPOINT') || 'https://s3.fr-par.scw.cloud';
    this.bucket = this.configService.get<string>('STORAGE_BUCKET') || '';

    if (!accessKeyId || !secretAccessKey || !this.bucket) {
      this.logger.warn('Configuration S3 incomplète. Les credentials ou le bucket ne sont pas définis.');
    }

    this.s3Client = new S3Client({
      region: this.region,
      endpoint: this.endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  /**
   * Upload un buffer vers S3
   * @param buffer Le contenu du fichier à uploader
   * @param key La clé (chemin) du fichier dans S3 (ex: "pdfs/invoice-123.pdf")
   * @param mimetype Le type MIME du fichier (optionnel)
   * @returns La clé du fichier uploadé
   */
  async upload(buffer: Buffer, key: string, mimetype?: string): Promise<string> {
    try {
      // Scaleway Object Storage peut ne pas supporter les ACLs, on les retire
      // La visibilité est gérée au niveau du bucket
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimetype || 'application/pdf',
        // ACL retiré car peut causer des erreurs 403 avec Scaleway
        // La visibilité est gérée via les politiques du bucket
      });

      const result = await this.s3Client.send(command);
      
      if (result.$metadata.httpStatusCode !== 200 && result.$metadata.httpStatusCode !== 204) {
        throw new Error(`Erreur lors de l'upload vers S3: HTTP ${result.$metadata.httpStatusCode}`);
      }

      this.logger.log(`Fichier uploadé avec succès: ${key}`);
      return key;
    } catch (error) {
      // Amélioration des logs d'erreur pour diagnostiquer les problèmes
      const errorDetails = {
        message: error.message,
        name: error.name,
        code: error.Code || error.code,
        httpStatusCode: error.$metadata?.httpStatusCode,
        bucket: this.bucket,
        key: key,
        endpoint: this.endpoint,
        region: this.region,
      };
      
      this.logger.error(
        `Erreur lors de l'upload vers S3 (key: ${key}): ${error.message}`,
        JSON.stringify(errorDetails, null, 2)
      );
      
      // Vérification spécifique pour les erreurs de credentials
      if (error.$metadata?.httpStatusCode === 403) {
        this.logger.error(
          'Erreur 403 Forbidden - Vérifiez que les credentials ont les permissions s3:PutObject sur le bucket'
        );
      }
      
      throw error;
    }
  }

  /**
   * Télécharge un fichier depuis S3
   * @param key La clé (chemin) du fichier dans S3
   * @returns Un stream lisible du fichier
   */
  async download(key: string): Promise<Readable> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const result = await this.s3Client.send(command);
      
      if (!result.Body) {
        throw new Error(`Fichier non trouvé dans S3: ${key}`);
      }

      this.logger.log(`Fichier téléchargé avec succès: ${key}`);
      return result.Body as Readable;
    } catch (error) {
      this.logger.error(`Erreur lors du téléchargement depuis S3 (key: ${key}): ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Génère une URL publique pour un fichier (si le bucket est public)
   * @param key La clé du fichier
   * @returns L'URL publique
   */
  getPublicUrl(key: string): string {
    // Pour Scaleway, l'URL est de la forme: https://<bucket>.s3.fr-par.scw.cloud/<key>
    // Ou selon la configuration de l'endpoint
    if (this.endpoint.includes('scw.cloud')) {
      const bucketName = this.bucket;
      const regionCode = this.region;
      return `https://${bucketName}.s3.${regionCode}.scw.cloud/${key}`;
    }
    // Format standard S3
    return `${this.endpoint}/${this.bucket}/${key}`;
  }
}
