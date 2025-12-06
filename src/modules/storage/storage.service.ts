import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor(private configService: ConfigService) {
    // Initialize S3 client
    const endpoint = this.configService.getOrThrow<string>('MINIO_ENDPOINT');
    const accessKeyId =
      this.configService.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretAccessKey =
      this.configService.getOrThrow<string>('MINIO_SECRET_KEY');
    const region = this.configService.get<string>('MINIO_REGION', 'us-east-1');

    this.bucketName =
      this.configService.getOrThrow<string>('MINIO_BUCKET_NAME');

    // Create S3 client configured for MinIO
    this.s3Client = new S3Client({
      endpoint, // MinIO endpoint (http://localhost:9000)
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      forcePathStyle: true, // Required for MinIO (not AWS S3)
    });

    this.logger.log(
      `Storage service initialized for bucket: ${this.bucketName}`,
    );
  }
  /**
   * Uploads a file to MinIO/S3 storage
   * @param fileBuffer - The file content as a Buffer
   * @param originalFilename - Original filename for extension detection
   * @returns The file path/key in storage
   */
  async uploadFile(
    fileBuffer: Buffer,
    originalFilename: string,
  ): Promise<string> {
    try {
      // Generate unique filename: UUID + original extension
      const fileExtension = originalFilename.split('.').pop();
      const uniqueFilename = `${uuidv4()}.${fileExtension}`;

      // Create path with date prefix for organization (optional but good practice)
      const datePrefix = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const filePath = `documents/${datePrefix}/${uniqueFilename}`;

      // Upload to MinIO
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: filePath,
        Body: fileBuffer,
        ContentType: this.getContentType(fileExtension ?? ''),
      });

      await this.s3Client.send(command);

      this.logger.log(`File uploaded successfully: ${filePath}`);
      return filePath;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;

      this.logger.error(`Failed to upload file: ${errorMessage}`, errorStack);
      throw new Error(`File upload failed: ${errorMessage}`);
    }
  }
  /**
   * Determines MIME type based on file extension
   * @param extension - File extension (without dot)
   * @returns MIME type string
   */
  private getContentType(extension: string): string {
    const contentTypes: Record<string, string> = {
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      doc: 'application/msword',
    };

    return contentTypes[extension.toLowerCase()] || 'application/octet-stream';
  }
}
