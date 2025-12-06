import { Module } from '@nestjs/common';
import { TestExtractionService } from './test-extraction.service';
import { TestExtractionController } from './test-extraction.controller';

@Module({
  controllers: [TestExtractionController],
  providers: [TestExtractionService],
  exports: [TestExtractionService],
})
export class TestExtractionModule {}
