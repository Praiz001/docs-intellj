export class DocumentResponseDto {
  id: string;
  originalFilename: string;
  filePath: string;
  fileType: string;
  fileSize: number;
  extractedText: string | null;
  summary: string | null;
  documentType: string | null;
  metadata: Record<string, any> | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}
