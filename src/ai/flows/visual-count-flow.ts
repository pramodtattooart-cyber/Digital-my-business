
'use server';
/**
 * @fileOverview A flow for counting objects in an image using AI.
 * 
 * - countObjects: Takes a photo and identifies/counts multiple similar items.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ObjectMarkerSchema = z.object({
  id: z.number().describe('The serial number of the item.'),
  x: z.number().describe('X coordinate as percentage of image width (0-100).'),
  y: z.number().describe('Y coordinate as percentage of image height (0-100).'),
  label: z.string().describe('Short name of the object detected.'),
});

const VisualCountInputSchema = z.object({
  photoDataUri: z
    .string()
    .describe(
      "A photo of items to count, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  itemName: z.string().optional().describe('What specific item should AI look for? (e.g., pipes, balls, bottles)'),
});
export type VisualCountInput = z.infer<typeof VisualCountInputSchema>;

const VisualCountOutputSchema = z.object({
  totalCount: z.number().describe('Total number of items found.'),
  itemType: z.string().describe('The name of the item being counted.'),
  markers: z.array(ObjectMarkerSchema).describe('Coordinates and IDs for each item to be marked on UI.'),
  summary: z.string().describe('A professional summary of the counting results.'),
});
export type VisualCountOutput = z.infer<typeof VisualCountOutputSchema>;

export async function countObjects(input: VisualCountInput): Promise<VisualCountOutput> {
  return await visualCountFlow(input);
}

const visualCountFlow = ai.defineFlow(
  {
    name: 'visualCountFlow',
    inputSchema: VisualCountInputSchema,
    outputSchema: VisualCountOutputSchema,
  },
  async ({ photoDataUri, itemName }) => {
    const { output } = await ai.generate({
      prompt: [
        { media: { url: photoDataUri } },
        { text: `You are a professional Industrial Asset Counter. 
        
        Task:
        1. Identify all separate ${itemName || 'items'} in the image.
        2. Count them precisely.
        3. For every single item found, provide its approximate center coordinates (x, y) as a percentage (0 to 100) relative to the image dimensions.
        4. Generate a unique ID (1, 2, 3...) for each item.
        
        Requirements:
        - Be extremely precise. 
        - Provide coordinates so I can draw circles over each item on the client.
        - Return the total count and a list of markers.` },
      ],
      output: { schema: VisualCountOutputSchema }
    });

    if (!output) {
      throw new Error('AI failed to perform counting grid synchronization.');
    }

    return output;
  }
);
