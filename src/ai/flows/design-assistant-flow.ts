'use server';
/**
 * @fileOverview AI Design Assistant flow.
 * 
 * Interprets natural language design commands and converts them into structured actions for the Fabric.js canvas.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const DesignCommandInputSchema = z.object({
  prompt: z.string().describe('The user command for the design (e.g., "add a red circle", "write Hello in blue").'),
  currentCanvasObjects: z.array(z.string()).optional().describe('List of current objects on canvas to understand context.'),
});

const DesignActionSchema = z.object({
  action: z.enum(['ADD_TEXT', 'ADD_SHAPE', 'CHANGE_COLOR', 'REMOVE_BG', 'CREATE_STENCIL', 'UNKNOWN']),
  payload: z.any().describe('The data needed for the action (e.g., { text: "Hello", color: "red" }).'),
  responseText: z.string().describe('The message AI should say back to the user.'),
});

export type DesignAction = z.infer<typeof DesignActionSchema>;

export async function processDesignCommand(input: z.infer<typeof DesignCommandInputSchema>): Promise<DesignAction> {
  const { output } = await ai.generate({
    prompt: `You are a Supreme Studio Assistant. Your task is to interpret user commands for a graphic design editor.
    
    User Command: "${input.prompt}"
    
    Convert this command into a structured action.
    - If they want text, use ADD_TEXT.
    - If they want a shape (circle, square), use ADD_SHAPE.
    - If they want to edit existing colors, use CHANGE_COLOR.
    - If they want a tattoo stencil, use CREATE_STENCIL.
    
    Respond in JSON format.`,
    output: { schema: DesignActionSchema },
  });

  return output || { action: 'UNKNOWN', payload: {}, responseText: 'I am not sure how to perform that command yet.' };
}
