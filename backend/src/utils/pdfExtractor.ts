import pdf from 'pdf-parse';
import * as fs from 'fs';
import * as path from 'path';

export async function extractTextFromPDF(filePath: string): Promise<string> {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    return data.text;
  } catch (error) {
    console.error('PDF extraction error:', error);
    throw new Error('Failed to extract text from PDF');
  }
}

export async function extractTextFromFile(filePath: string): Promise<string> {
  const ext = path.extname(filePath).toLowerCase();
  
  if (ext === '.pdf') {
    return extractTextFromPDF(filePath);
  } else {
    // For non-PDF files, read as plain text (if applicable)
    try {
      return fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      console.error('File reading error:', error);
      throw new Error('Failed to read file');
    }
  }
}

export function cleanupFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error('File cleanup error:', error);
  }
}
