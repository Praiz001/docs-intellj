import { Controller } from '@nestjs/common';
import { TestExtractionService } from './test-extraction.service';

@Controller('test-extraction')
export class TestExtractionController {
  constructor(private readonly testExtractionService: TestExtractionService) {}
}
