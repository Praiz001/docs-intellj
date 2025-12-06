import { Test, TestingModule } from '@nestjs/testing';
import { TestExtractionService } from './test-extraction.service';

describe('TestExtractionService', () => {
  let service: TestExtractionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TestExtractionService],
    }).compile();

    service = module.get<TestExtractionService>(TestExtractionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
