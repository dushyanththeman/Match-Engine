import { GoogleGenerativeAI } from '@google/generative-ai';
import { AIProvider } from './index';
import { getPrompts } from '../utils/prompts';
import { config } from '../config/env';

const genAI = new GoogleGenerativeAI(config.geminiApiKey);
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash"
});

export const geminiProvider: AIProvider = {
  async extractStructuredData(rawText: string, documentType: 'po' | 'grn' | 'invoice'): Promise<any> {
    // Check if PDF text extraction returned empty content
    if (!rawText || rawText.trim().length < 50) {
      throw new Error('PDF text extraction returned empty content - file may be image-based or scanned. Please use a text-based PDF or OCR the document first.');
    }

    const prompt = getPrompts(documentType, rawText);
    
    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      // Clean up the response - remove markdown code blocks if present
      const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
      
      // Parse JSON
      const parsedData = JSON.parse(cleanedText);
      return parsedData;
    } catch (error) {
      console.error('Gemini API error:', error);
      throw new Error('Failed to extract data using Gemini');
    }
  },
};
