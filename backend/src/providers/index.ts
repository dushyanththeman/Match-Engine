import { geminiProvider } from './gemini';
import { groqProvider } from './groq';

export interface AIProvider {
  extractStructuredData(rawText: string, documentType: 'po' | 'grn' | 'invoice'): Promise<any>;
}

export function getProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER || 'gemini'; // 'gemini' | 'groq'
  if (provider === 'groq') return groqProvider;
  return geminiProvider;
}

export function getFallbackProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER || 'gemini';
  // Return the opposite provider as fallback
  if (provider === 'groq') return geminiProvider;
  return groqProvider;
}

export function getProviderName(provider: AIProvider): string {
  if (provider === groqProvider) return 'groq';
  return 'gemini';
}
