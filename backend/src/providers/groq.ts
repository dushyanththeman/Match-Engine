import Groq from 'groq-sdk';
import { AIProvider } from './index';
import { getPrompts } from '../utils/prompts';
import { config } from '../config/env';

const groq = new Groq({ apiKey: config.groqApiKey });

export const groqProvider: AIProvider = {
  async extractStructuredData(rawText: string, documentType: 'po' | 'grn' | 'invoice'): Promise<any> {
    // Check if PDF text extraction returned empty content
    if (!rawText || rawText.trim().length < 50) {
      throw new Error('PDF text extraction returned empty content - file may be image-based or scanned. Please use a text-based PDF or OCR the document first.');
    }

    const prompt = getPrompts(documentType, rawText);
    
    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: 'You are a precise data extraction assistant. Always return valid JSON only, no markdown, no backticks, no additional text.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0,
        response_format: { type: 'json_object' },
        max_tokens: 4000,
      });
      
      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content returned from Groq');
      }
      
      const parsedData = JSON.parse(content);
      return parsedData;
    } catch (error) {
      console.error('Groq API error:', error);
      throw new Error('Failed to extract data using Groq');
    }
  },
};
