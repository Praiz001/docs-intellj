import { Test, TestingModule } from '@nestjs/testing';
import { TestExtractionController } from './test-extraction.controller';
import { TestExtractionService } from './test-extraction.service';

describe('TestExtractionController', () => {
  let controller: TestExtractionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TestExtractionController],
      providers: [TestExtractionService],
    }).compile();

    controller = module.get<TestExtractionController>(TestExtractionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
