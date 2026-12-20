'use server';
/**
 * @fileOverview A flow for generating professional job descriptions and requirements using AI.
 * 
 * - generateJobScript - Generates description and requirements based on job title and category.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const JobGeneratorInputSchema = z.object({
  title: z.string().describe('The job title or designation.'),
  category: z.string().describe('The job category (e.g. Tattoo Artist, Manager).'),
});
export type JobGeneratorInput = z.infer<typeof JobGeneratorInputSchema>;

const JobGeneratorOutputSchema = z.object({
  description: z.string().describe('A professional, catchy job description.'),
  requirements: z.string().describe('A bulleted list of skill nodes and requirements.'),
});
export type JobGeneratorOutput = z.infer<typeof JobGeneratorOutputSchema>;

export async function generateJobScript(input: JobGeneratorInput): Promise<JobGeneratorOutput> {
  return await jobGeneratorFlow(input);
}

const jobGeneratorFlow = ai.defineFlow(
  {
    name: 'jobGeneratorFlow',
    inputSchema: JobGeneratorInputSchema,
    outputSchema: JobGeneratorOutputSchema,
  },
  async ({ title, category }) => {
    const { output } = await ai.generate({
      prompt: `You are a professional HR director for a premium Tattoo and Design Studio.
      Generate a professional job description and requirements for the following role:
      
      Job Title: ${title}
      Category: ${category}
      
      Requirements:
      1. Description: High-energy, professional, and appealing to creative talent. Mix of Hindi and English where appropriate.
      2. Requirements: Clear, bulleted list of 5-7 key skills and mandatory qualifications.
      
      Respond in JSON format.`,
      output: { schema: JobGeneratorOutputSchema }
    });

    if (!output) {
      throw new Error('AI failed to generate job script.');
    }

    return output;
  }
);
