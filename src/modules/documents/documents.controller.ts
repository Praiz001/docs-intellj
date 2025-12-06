import {
  Controller,
  Get,
  Post,
  Param,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentsService } from './documents.service';
import { UploadDocumentResponseDto } from './dto/upload-document-response.dto';
import { DocumentResponseDto } from './dto/document-response.dto';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          new FileTypeValidator({ fileType: /(pdf|docx)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ): Promise<UploadDocumentResponseDto> {
    return this.documentsService.uploadDocument(file);
  }

  @Post(':id/analyze')
  async analyze(@Param('id') id: string): Promise<DocumentResponseDto> {
    return this.documentsService.analyzeDocument(id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<DocumentResponseDto> {
    return this.documentsService.getDocument(id);
  }
}
