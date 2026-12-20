'use server';
/**
 * @fileOverview A flow for fetching weather data.
 *
 * - getWeather: Fetches weather data for a given city.
 * - WeatherInput: Input schema for the weather flow.
 * - WeatherData: Output schema for the weather flow.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {Tool} from 'genkit/tool';

// Define input and output schemas
const WeatherInputSchema = z.object({
  city: z.string().describe('The city to get the weather for'),
});
export type WeatherInput = z.infer<typeof WeatherInputSchema>;

const WeatherDataSchema = z.object({
  current: z.object({
    city: z.string(),
    temperature: z.number(),
    condition: z.string(),
    wind_speed: z.number(),
    pressure: z.number(),
    humidity: z.number(),
    visibility: z.number(),
    feels_like: z.number(),
  }),
  forecast: z.array(
    z.object({
      day: z.string(),
      date: z.string(),
      temp_max: z.number(),
      temp_min: z.number(),
      condition: z.string(),
      wind_speed: z.number(),
      humidity: z.number(),
    })
  ),
});
export type WeatherData = z.infer<typeof WeatherDataSchema>;

// Mock weather API tool
const getWeatherTool: Tool = ai.defineTool(
  {
    name: 'getWeatherTool',
    description: 'Returns the current weather and a 2-day forecast for a city.',
    inputSchema: WeatherInputSchema,
    outputSchema: WeatherDataSchema,
  },
  async ({city}) => {
    // In a real application, you would call a weather API here.
    // For this example, we'll return mock data.
    console.log(`Fetching mock weather for ${city}`);
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);

    const conditions = ['Clear', 'Clouds', 'Rain'];

    return {
      current: {
        city: city,
        temperature: 25,
        condition: conditions[1],
        wind_speed: 15,
        pressure: 1013,
        humidity: 50,
        visibility: 10000,
        feels_like: 26,
      },
      forecast: [
        {
          day: 'Today',
          date: today.toISOString(),
          temp_max: 28,
          temp_min: 24,
          condition: conditions[1],
          wind_speed: 21,
          humidity: 38,
        },
        {
          day: 'Tomorrow',
          date: tomorrow.toISOString(),
          temp_max: 29,
          temp_min: 25,
          condition: conditions[0],
          wind_speed: 22,
          humidity: 37,
        },
      ],
    };
  }
);

const getWeatherFlow = ai.defineFlow(
  {
    name: 'getWeatherFlow',
    inputSchema: WeatherInputSchema,
    outputSchema: WeatherDataSchema,
  },
  async input => {
    const {output} = await getWeatherTool.run(input);
    if (!output) throw new Error('Weather data could not be fetched.');
    return output;
  }
);

export async function getWeather(input: WeatherInput): Promise<WeatherData> {
  return await getWeatherFlow(input);
}
