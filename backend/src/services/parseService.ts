import { getProvider, getFallbackProvider, getProviderName } from '../providers';
import { isDevelopment } from '../config/env';

export class ParseService {
  async extractData(rawText: string, documentType: 'po' | 'grn' | 'invoice'): Promise<any> {
    // Debug: log raw text extraction details
    console.log(`[ParseService] Raw text length: ${rawText.length} characters`);
    console.log(`[ParseService] First 200 characters: "${rawText.substring(0, 200)}"`);
    
    const primaryProvider = getProvider();
    const fallbackProvider = getFallbackProvider();
    
    // Try primary provider first
    try {
      console.log(`[ParseService] Using provider: ${getProviderName(primaryProvider)}`);
      const processedText = this.preprocessTextForProvider(rawText, primaryProvider);
      const parsedData = await primaryProvider.extractStructuredData(processedText, documentType);
      
      if (isDevelopment) {
        console.log('Parsed JSON:', JSON.stringify(parsedData, null, 2));
      }
      
      return parsedData;
    } catch (primaryError) {
      console.error(`[ParseService] Primary provider failed:`, primaryError);
      console.log(`[ParseService] Falling back to ${getProviderName(fallbackProvider)}`);
      
      // Try fallback provider
      try {
        console.log(`[ParseService] Using provider: ${getProviderName(fallbackProvider)}`);
        const processedText = this.preprocessTextForProvider(rawText, fallbackProvider);
        const parsedData = await fallbackProvider.extractStructuredData(processedText, documentType);
        
        if (isDevelopment) {
          console.log('Parsed JSON (from fallback):', JSON.stringify(parsedData, null, 2));
        }
        
        return parsedData;
      } catch (fallbackError) {
        console.error(`[ParseService] Fallback provider also failed:`, fallbackError);
        throw new Error(`Both AI providers failed. Primary: ${(primaryError as Error).message}, Fallback: ${(fallbackError as Error).message}`);
      }
    }
  }

  private preprocessTextForProvider(rawText: string, provider: any): string {
    const providerName = getProviderName(provider);
    
    // Truncate text for Groq free tier limits
    if (providerName === 'groq' && rawText.length > 6000) {
      const originalLength = rawText.length;
      const truncated = rawText.substring(0, 6000);
      console.log(`[ParseService] Warning: text truncated from ${(originalLength / 1000).toFixed(1)}k to 6k chars for Groq free tier`);
      return truncated;
    }
    
    return rawText;
  }

  validateParsedData(parsedData: any, documentType: 'po' | 'grn' | 'invoice'): boolean {
  if (!parsedData || typeof parsedData !== 'object') {
    return false;
  }

  // items array must exist (can be empty if doc has no line items yet)
  const hasItems = Array.isArray(parsedData.items);

  switch (documentType) {
    case 'po':
      // poNumber is the only hard requirement — date/items can be null/empty
      return !!(parsedData.poNumber && hasItems);
    case 'grn':
      // grnNumber OR poNumber must exist (some GRNs only have one)
      return !!((parsedData.grnNumber || parsedData.poNumber) && hasItems);
    case 'invoice':
      return !!(parsedData.invoiceNumber && hasItems);
    default:
      return false;
  }
}

}

export const parseService = new ParseService();
