
'use server';
/**
 * @fileOverview A flow for extracting and formatting text from images (OCR) with deep scripting.
 * 
 * - extractTextFromImage: Uses Gemini 2.5 Flash to perfectly extract text and structure it professionally.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const OcrInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of a document or notebook, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type OcrInput = z.infer<typeof OcrInputSchema>;

const OcrOutputSchema = z.object({
  extractedText: z.string().describe('The professional, structured, and typed extracted text from the image.'),
  summary: z.string().describe('A brief professional summary of what the document is about.'),
});
export type OcrOutput = z.infer<typeof OcrOutputSchema>;

export async function extractTextFromImage(input: OcrInput): Promise<OcrOutput> {
  return await ocrFlow(input);
}

const ocrFlow = ai.defineFlow(
  {
    name: 'ocrFlow',
    inputSchema: OcrInputSchema,
    outputSchema: OcrOutputSchema,
  },
  async ({ photoDataUri }) => {
    const { output } = await ai.generate({
      prompt: [
        { media: { url: photoDataUri } },
        { text: `You are a professional Neural Transcription Assistant. 

Your task:
1. Extract ALL text from this image with 100% precision.
2. If it's a notebook or handwritten sheet, interpret the writing perfectly.
3. STRUCTURE the output beautifully. Use headers, bullet points, or table-like alignment if numbers or lists are present.
4. TYPE IT OUT PROFESSIONALLY. If it looks like a list of contacts, format it as a directory. If it's business notes, format it as a meeting report.
5. Provide a deep summary of the core content.

Be accurate, professional, and thorough. Transform the raw image into a clean, digital master-script.` },
      ],
      output: { schema: OcrOutputSchema }
    });

    if (!output) {
      throw new Error('Neural extraction failed to provide a valid signal.');
    }

    return output;
  }
);
