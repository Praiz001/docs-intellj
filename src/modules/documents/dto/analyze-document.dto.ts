export interface AnalyzeDocumentResponse {
  summary: string;
  documentType: string;
  metadata: {
    dates?: string[];
    amounts?: number[];
    names?: string[];
    companies?: string[];
    [key: string]: any;
  };
}
