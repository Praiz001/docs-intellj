import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AnalyzeDocumentResponse } from '../documents/dto/analyze-document.dto';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiKey: string;
  private readonly apiUrl = 'https://openrouter.ai/api/v1/chat/completions';
  private readonly model = 'gpt-4o-mini';

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    this.apiKey = this.configService.getOrThrow<string>('OPENROUTER_API_KEY');
  }

  /**
   * Analyzes document text and extracts summary, type, and metadata
   * @param extractedText - The text extracted from the document
   * @returns Analysis result with summary, document type, and metadata
   */
  async analyzeDocument(
    extractedText: string,
  ): Promise<AnalyzeDocumentResponse> {
    try {
      const prompt = this.buildAnalysisPrompt(extractedText);

      const response = await firstValueFrom(
        this.httpService.post(
          this.apiUrl,
          {
            model: this.model,
            messages: [
              {
                role: 'user',
                content: prompt,
              },
            ],
            response_format: { type: 'json_object' }, // Force JSON response
          },
          {
            headers: {
              Authorization: `Bearer ${this.apiKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'http://localhost:3000', // Optional: your app URL
            },
          },
        ),
      );

      const result = this.parseResponse(response.data);
      this.logger.log('Document analysis completed successfully');
      return result;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`AI analysis failed: ${errorMessage}`);
      throw new Error(`AI analysis failed: ${errorMessage}`);
    }
  }

  /**
   * Builds the prompt for document analysis
   * @param text - Extracted document text
   * @returns Formatted prompt string
   */
  private buildAnalysisPrompt(text: string): string {
    return `Analyze the following document and provide a JSON response with the following structure:
{
  "summary": "A concise 2-3 sentence summary of the document",
  "documentType": "The type of document (e.g., invoice, CV, report, letter, contract, receipt, etc.)",
  "metadata": {
    "dates": ["any dates found in the document"],
    "amounts": [any monetary amounts found],
    "names": ["any person names found"],
    "companies": ["any company/organization names found"],
    "other": "any other relevant metadata fields"
  }
}
  Document text:
${text.substring(0, 8000)}${text.length > 8000 ? '...' : ''}

Provide only valid JSON, no additional text.`;
  }

  /**
   * Parses the LLM response and validates structure
   * @param responseData - Raw response from OpenRouter API
   * @returns Parsed and validated analysis result
   */
  private parseResponse(responseData: any): AnalyzeDocumentResponse {
    try {
      // Type assertion for OpenRouter API response structure
      const apiResponse = responseData as {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
      };

      const content = apiResponse.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('No content in AI response');
      }

      // Parse JSON response
      const parsed = JSON.parse(content) as {
        summary?: string;
        documentType?: string;
        metadata?: Record<string, any>;
      };

      // Validate and structure response
      return {
        summary: parsed.summary || 'No summary available',
        documentType: parsed.documentType || 'unknown',
        metadata: parsed.metadata || {},
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Failed to parse AI response: ${errorMessage}`);
      throw new Error(`Failed to parse AI response: ${errorMessage}`);
    }
  }
}
