
'use server';
/**
 * @fileOverview A flow for chat-related AI assistance.
 * 
 * - suggestReply: Suggests a professional reply based on chat history.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const ChatAiInputSchema = z.object({
  history: z.array(z.string()).describe('The last few messages in the conversation.'),
  businessType: z.string().optional().default('Tattoo & Design'),
});
export type ChatAiInput = z.infer<typeof ChatAiInputSchema>;

const ChatAiOutputSchema = z.object({
  suggestedReply: z.string().describe('The professional suggested reply.'),
});
export type ChatAiOutput = z.infer<typeof ChatAiOutputSchema>;

export async function suggestReply(input: ChatAiInput): Promise<ChatAiOutput> {
  return await chatAiFlow(input);
}

const chatAiFlow = ai.defineFlow(
  {
    name: 'chatAiFlow',
    inputSchema: ChatAiInputSchema,
    outputSchema: ChatAiOutputSchema,
  },
  async ({ history, businessType }) => {
    const { output } = await ai.generate({
      prompt: `You are a professional business assistant for a ${businessType} studio. 
      Based on the following conversation history, suggest a professional and helpful reply in Hindi and English.
      
      Conversation:
      ${history.join('\n')}
      
      Keep it concise and action-oriented.`,
      output: { schema: ChatAiOutputSchema }
    });

    if (!output) {
      return { suggestedReply: 'Let me look into that for you. / मुझे इसे देखने दें।' };
    }

    return output;
  }
);
