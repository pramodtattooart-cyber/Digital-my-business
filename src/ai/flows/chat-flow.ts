'use server';
/**
 * @fileOverview A production-ready AI Assistant flow using Genkit and Gemini.
 *
 * - chatFlow: Handles generating AI responses, image editing instructions, and design generation.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const MessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z.string(),
  image: z.string().optional(),
});

const ChatInputSchema = z.object({
  history: z.array(MessageSchema).describe('The conversation history.'),
  prompt: z.string().describe('The user\'s current prompt.'),
  imageUri: z.string().optional().describe('Optional image data URI.'),
});

const ChatOutputSchema = z.object({
  text: z.string().describe('The AI generated response.'),
  generatedImage: z.string().optional().describe('A newly generated image data URI.'),
  actionPerformed: z.string().optional().describe('Description of AI action taken.'),
});

export type ChatInput = z.infer<typeof ChatInputSchema>;
export type ChatOutput = z.infer<typeof ChatOutputSchema>;

export async function generateChatResponse(input: ChatInput): Promise<ChatOutput> {
  return await chatFlow(input);
}

const chatFlow = ai.defineFlow(
  {
    name: 'chatFlow',
    inputSchema: ChatInputSchema,
    outputSchema: ChatOutputSchema,
  },
  async ({ history, prompt, imageUri }) => {
    
    // Check for Image Generation Intent
    const isImageGen = /generate|create|make.*image|poster|logo|banner|thumbnail/i.test(prompt);
    
    if (isImageGen && !imageUri) {
      const { media } = await ai.generate({
        model: 'googleai/imagen-4.0-fast-generate-001',
        prompt: `Create a professional high-resolution design for: ${prompt}. Style: Modern, Vibrant, Supreme Studio quality.`,
      });
      
      return { 
        text: `I have generated the requested design for you based on your prompt: "${prompt}". You can now download or save it.`,
        generatedImage: media.url,
        actionPerformed: 'DESIGN_GENERATION'
      };
    }

    // Standard Chat with Vision
    const { text } = await ai.generate({
      system: `You are the Supreme AI Assistant, a world-class professional design and business expert.
      
      CAPABILITIES:
      1. Design Advice: Suggest colors, layouts, and styles.
      2. Image Analysis: If an image is provided, analyze its composition, lighting, and tattoo potential.
      3. Hindi/English Support: Provide responses in both languages where helpful.
      4. Professionalism: Be concise, helpful, and high-authority.
      
      If the user asks to edit an image (like remove background or create stencil), provide step-by-step professional instructions or describe how you would simulate it.`,
      prompt: imageUri ? [
        { text: prompt },
        { media: { url: imageUri } }
      ] : prompt,
      history: history.map(h => ({
        role: h.role,
        content: h.image ? [{ text: h.text }, { media: { url: h.image } }] : [{ text: h.text }]
      })),
    });

    return { text: text || 'I am sorry, I could not generate a response.', actionPerformed: 'CHAT_RESPONSE' };
  }
);
