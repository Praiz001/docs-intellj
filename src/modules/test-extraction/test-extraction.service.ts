import { Injectable, Logger } from '@nestjs/common';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as mammoth from 'mammoth';

export enum SupportedFileType {
  PDF = 'PDF',
  DOCX = 'DOCX',
}

@Injectable()
export class TestExtractionService {
  private readonly logger = new Logger(TestExtractionService.name);

  /**
   * Extracts text from a PDF or DOCX file
   * @param fileBuffer - The file content as a Buffer
   * @param fileType - The type of file (PDF or DOCX)
   * @returns Extracted text as a string
   */
  async extractText(
    fileBuffer: Buffer,
    fileType: SupportedFileType,
  ): Promise<string> {
    try {
      switch (fileType) {
        case SupportedFileType.PDF:
          return await this.extractFromPdf(fileBuffer);
        case SupportedFileType.DOCX:
          return await this.extractFromDocx(fileBuffer);
        default:
          throw new Error(`Unsupported file type: ${fileType as string}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Text extraction failed: ${errorMessage}`);
      throw new Error(`Failed to extract text: ${errorMessage}`);
    }
  }

  /**
   * Extracts text from a PDF file using pdfjs-dist
   * @param fileBuffer - PDF file buffer
   * @returns Extracted text
   */
  private async extractFromPdf(fileBuffer: Buffer): Promise<string> {
    try {
      // Convert Buffer to Uint8Array (required by pdfjs-dist)
      const uint8Array = new Uint8Array(fileBuffer);
      const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
      const pdf = await loadingTask.promise;

      let fullText = '';

      // Extract text from all pages
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => {
            // Check if item has 'str' property (TextItem), otherwise it's TextMarkedContent
            return 'str' in item ? item.str || '' : '';
          })
          .join(' ');
        fullText += pageText + '\n';
      }

      const text = fullText.trim();

      if (!text || text.length === 0) {
        this.logger.warn('PDF appears to be empty or image-only');
        return '';
      }

      this.logger.log(`Extracted ${text.length} characters from PDF`);
      return text;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`PDF extraction failed: ${errorMessage}`);
    }
  }

  /**
   * Extracts text from a DOCX file using mammoth
   * @param fileBuffer - DOCX file buffer
   * @returns Extracted text
   */
  private async extractFromDocx(fileBuffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      const text = result.value.trim();

      if (!text || text.length === 0) {
        this.logger.warn('DOCX appears to be empty');
        return '';
      }

      this.logger.log(`Extracted ${text.length} characters from DOCX`);
      return text;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`DOCX extraction failed: ${errorMessage}`);
    }
  }
  /**
   * Determines file type from filename
   * @param filename - Original filename
   * @returns SupportedFileType or null if unsupported
   */
  getFileType(filename: string): SupportedFileType | null {
    const extension = filename.split('.').pop()?.toLowerCase();

    switch (extension) {
      case 'pdf':
        return SupportedFileType.PDF;
      case 'docx':
        return SupportedFileType.DOCX;
      default:
        return null;
    }
  }
}
