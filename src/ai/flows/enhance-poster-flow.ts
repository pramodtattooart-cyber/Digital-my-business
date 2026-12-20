'use server';
/**
 * @fileOverview A flow for enhancing an existing poster/image using AI.
 * 
 * - enhancePoster: Takes a reference image and instructions to generate an improved version.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const EnhancePosterInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of a poster or reference, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  instructions: z.string().describe('Instructions on how to enhance or advance the image.'),
});
export type EnhancePosterInput = z.infer<typeof EnhancePosterInputSchema>;

const EnhancePosterOutputSchema = z.object({
  imageUrl: z.string().describe('The data URI of the enhanced image.'),
});
export type EnhancePosterOutput = z.infer<typeof EnhancePosterOutputSchema>;

export async function enhancePoster(input: EnhancePosterInput): Promise<EnhancePosterOutput> {
  return await enhancePosterFlow(input);
}

const enhancePosterFlow = ai.defineFlow(
  {
    name: 'enhancePosterFlow',
    inputSchema: EnhancePosterInputSchema,
    outputSchema: EnhancePosterOutputSchema,
  },
  async ({ photoDataUri, instructions }) => {
    const { media } = await ai.generate({
      model: 'googleai/gemini-2.5-flash-image',
      prompt: [
        { media: { url: photoDataUri } },
        { text: `You are a supreme graphic designer. Take this uploaded image as a reference and create a much more ADVANCED and PROFESSIONAL version of it. 
        Follow these specific user instructions: "${instructions}". 
        Make it high-resolution, vibrant, and suitable for a viral social media post. Use modern typography and cinematic lighting.` },
      ],
      config: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    });

    if (!media || !media.url) {
      throw new Error('AI Enhancement failed.');
    }

    return { imageUrl: media.url };
  }
);
