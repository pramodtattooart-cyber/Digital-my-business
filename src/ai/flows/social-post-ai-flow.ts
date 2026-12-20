
'use server';
/**
 * @fileOverview A flow for automating social media post strategy using AI.
 * 
 * - generateSocialStrategy: Generates a full post strategy based on a topic including multiple thumbnail concepts.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SocialStrategyInputSchema = z.object({
  topic: z.string().describe('The topic or idea for the social media post.'),
});
export type SocialStrategyInput = z.infer<typeof SocialStrategyInputSchema>;

const ThumbnailConceptSchema = z.object({
  style: z.string().describe('The design style (e.g., Cinematic, Minimal, Bold, Comic).'),
  description: z.string().describe('Detailed prompt for image generation.'),
});

const SocialStrategyOutputSchema = z.object({
  title: z.string().describe('A catchy title for the post.'),
  caption: z.string().describe('A long, engaging caption/story for the post.'),
  tags: z.string().describe('Recommended hashtags and tags separated by commas.'),
  category: z.string().describe('The most suitable category for this post.'),
  platforms: z.array(z.string()).describe('List of platform IDs.'),
  audience: z.object({
    ageFrom: z.number(),
    ageTo: z.number(),
    location: z.string(),
  }),
  thumbnailConcepts: z.array(ThumbnailConceptSchema).length(3).describe('Three distinct design references for the thumbnail.'),
});
export type SocialStrategyOutput = z.infer<typeof SocialStrategyOutputSchema>;

export async function generateSocialStrategy(input: SocialStrategyInput): Promise<SocialStrategyOutput> {
  return await socialStrategyFlow(input);
}

const socialStrategyFlow = ai.defineFlow(
  {
    name: 'socialStrategyFlow',
    inputSchema: SocialStrategyInputSchema,
    outputSchema: SocialStrategyOutputSchema,
  },
  async ({ topic }) => {
    const { output } = await ai.generate({
      prompt: `You are a social media master for a professional studio. 
      Based on the topic: "${topic}", generate a complete viral post strategy.
      
      Requirements:
      - Title: Professional and catchy.
      - Caption: Detailed, emotional, and action-oriented (mix of Hindi and English if possible).
      - Tags: High-performing hashtags.
      - Category: One of (Business, Offer / Sale, Appointment, Tattoo, Mehandi, Studio Ad, Reel/Short).
      - Platforms: Choose from (whatsapp, youtube, facebook, instagram, x, snapchat, linkedin, tiktok).
      - Audience: Suggest ideal age range and location.
      - Thumbnail Concepts: Provide exactly 3 DIFFERENT design styles (e.g., "Cinematic Photography", "3D Digital Art", "Minimalist Vector"). For each, write a detailed 2-sentence generation prompt.
      
      Be creative and supreme!`,
      output: { schema: SocialStrategyOutputSchema }
    });

    if (!output) {
      throw new Error('AI failed to generate strategy.');
    }

    return output;
  }
);
