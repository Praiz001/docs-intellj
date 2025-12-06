import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Document, FileType, DocumentStatus } from './entities/document.entity';
import { StorageService } from '../storage/storage.service';
import {
  TestExtractionService,
  SupportedFileType,
} from '../test-extraction/test-extraction.service';
import { AiService } from '../ai/ai.service';
import { UploadDocumentResponseDto } from './dto/upload-document-response.dto';
import { DocumentResponseDto } from './dto/document-response.dto';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    @InjectRepository(Document)
    private documentRepository: Repository<Document>,
    private storageService: StorageService,
    private textExtractionService: TestExtractionService,
    private aiService: AiService,
  ) {}

  /**
   * Uploads a document, extracts text, and saves to database
   */
  async uploadDocument(
    file: Express.Multer.File,
  ): Promise<UploadDocumentResponseDto> {
    try {
      // Validate file
      if (!file) {
        throw new BadRequestException('No file provided');
      }

      // Determine file type
      const fileType = this.textExtractionService.getFileType(
        file.originalname,
      );
      if (!fileType) {
        throw new BadRequestException(
          'Unsupported file type. Only PDF and DOCX are supported.',
        );
      }

      // Validate file size (5MB max)
      const maxSize = 5 * 1024 * 1024; // 5MB in bytes
      if (file.size > maxSize) {
        throw new BadRequestException('File size exceeds 5MB limit');
      }

      // Upload to MinIO
      this.logger.log(`Uploading file: ${file.originalname}`);
      const filePath = await this.storageService.uploadFile(
        file.buffer,
        file.originalname,
      );

      // Extract text
      this.logger.log(`Extracting text from: ${file.originalname}`);
      const extractedText = await this.textExtractionService.extractText(
        file.buffer,
        fileType,
      );

      // Map file type to entity enum
      const documentFileType =
        fileType === SupportedFileType.PDF ? FileType.PDF : FileType.DOCX;

      // Save to database
      const document = this.documentRepository.create({
        originalFilename: file.originalname,
        filePath,
        fileType: documentFileType,
        fileSize: file.size,
        extractedText,
        status: DocumentStatus.UPLOADED,
      });

      const savedDocument = await this.documentRepository.save(document);
      this.logger.log(`Document saved with ID: ${savedDocument.id}`);

      return {
        id: savedDocument.id,
        originalFilename: savedDocument.originalFilename,
        fileType: savedDocument.fileType,
        fileSize: savedDocument.fileSize,
        status: savedDocument.status,
        message: 'Document uploaded and text extracted successfully',
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Upload failed: ${errorMessage}`);
      throw error instanceof BadRequestException
        ? error
        : new BadRequestException(`Upload failed: ${errorMessage}`);
    }
  }

  /**
   * Analyzes a document using AI
   */
  async analyzeDocument(id: string): Promise<DocumentResponseDto> {
    try {
      // Find document
      const document = await this.documentRepository.findOne({
        where: { id },
      });

      if (!document) {
        throw new NotFoundException(`Document with ID ${id} not found`);
      }

      if (!document.extractedText) {
        throw new BadRequestException(
          'Document has no extracted text to analyze',
        );
      }

      // Update status to processing
      document.status = DocumentStatus.PROCESSING;
      await this.documentRepository.save(document);

      try {
        // Call AI service
        this.logger.log(`Analyzing document: ${id}`);
        const analysis = await this.aiService.analyzeDocument(
          document.extractedText,
        );

        // Update document with analysis results
        document.summary = analysis.summary;
        document.documentType = analysis.documentType;
        document.metadata = analysis.metadata;
        document.status = DocumentStatus.ANALYZED;

        await this.documentRepository.save(document);
        this.logger.log(`Document analyzed successfully: ${id}`);

        return this.mapToResponseDto(document);
      } catch (aiError) {
        // Update status to failed if AI analysis fails
        document.status = DocumentStatus.FAILED;
        await this.documentRepository.save(document);
        throw aiError;
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Analysis failed: ${errorMessage}`);
      throw error instanceof NotFoundException ||
        error instanceof BadRequestException
        ? error
        : new BadRequestException(`Analysis failed: ${errorMessage}`);
    }
  }

  /**
   * Gets a document by ID
   */
  async getDocument(id: string): Promise<DocumentResponseDto> {
    const document = await this.documentRepository.findOne({
      where: { id },
    });

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }

    return this.mapToResponseDto(document);
  }

  /**
   * Maps Document entity to response DTO
   */
  private mapToResponseDto(document: Document): DocumentResponseDto {
    return {
      id: document.id,
      originalFilename: document.originalFilename,
      filePath: document.filePath,
      fileType: document.fileType,
      fileSize: document.fileSize,
      extractedText: document.extractedText,
      summary: document.summary,
      documentType: document.documentType,
      metadata: document.metadata,
      status: document.status,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
