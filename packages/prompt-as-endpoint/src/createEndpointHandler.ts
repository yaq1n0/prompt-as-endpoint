import { z } from 'zod';
import { namedLenientFormat } from './stringHelpers';

/** A single message in an LLM conversation */
export type LLMMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

/** A function that calls an LLM with a messages array and returns the response string */
export type LLMCall = (messages: LLMMessage[]) => Promise<string>;

/** Strip markdown code fences (```json ... ``` or ``` ... ```) from LLM output.
 *  Handles preamble text before the fence (e.g. "Here's the JSON:\n```json\n{...}\n```") */
export const extractJSON = (response: string): string => {
  const fenceMatch = response.match(/```(?:json)?\s*\n([\s\S]*?)\n?```\s*$/);
  if (fenceMatch) return fenceMatch[1]!.trim();
  return response.trim();
};

/** Options for createEndpointHandler */
export type CreateEndpointHandlerOptions<
  TInput extends z.ZodObject<z.ZodRawShape>,
  TOutput extends z.ZodSchema,
> = {
  inputSchema: TInput;
  outputSchema: TOutput;
  prompt: string;
  call: LLMCall;
  systemPrompt?: string;
  maxRetries?: number;
};

/** A handler function returned by createEndpointHandler, with its inputSchema attached */
export type EndpointHandler<TInput, TOutput> = ((
  input: TInput
) => Promise<TOutput>) & {
  inputSchema: z.ZodSchema<TInput>;
};

export const createEndpointHandler = <
  TInput extends z.ZodObject<z.ZodRawShape>,
  TOutput extends z.ZodSchema,
>(
  options: CreateEndpointHandlerOptions<TInput, TOutput>
): EndpointHandler<z.infer<TInput>, z.infer<TOutput>> => {
  const {
    inputSchema,
    outputSchema,
    prompt,
    call,
    systemPrompt,
    maxRetries = 0,
  } = options;

  const handler = async (input: z.infer<TInput>): Promise<z.infer<TOutput>> => {
    // 1. Validate input against Zod schema
    const inputResult = inputSchema.safeParse(input);
    if (!inputResult.success) {
      throw new Error(`Input validation failed: ${inputResult.error.message}`);
    }

    // 2. Interpolate validated input into prompt (coerce all values to strings)
    const stringData: Record<string, string> = {};
    for (const [key, value] of Object.entries(
      inputResult.data as Record<string, unknown>
    )) {
      stringData[key] = String(value);
    }
    const populatedPrompt = namedLenientFormat(prompt, stringData);

    // 3. Build messages array
    const messages: LLMMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: populatedPrompt });

    // 4. Call LLM with retry loop
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const response = await call(messages);

      // 5. Strip code fences and parse JSON
      const cleaned = extractJSON(response);
      let jsonResponse: unknown;
      try {
        jsonResponse = JSON.parse(cleaned);
      } catch {
        if (attempt < maxRetries) {
          messages.push({ role: 'assistant', content: response });
          messages.push({
            role: 'user',
            content: `Your response is not valid JSON. Please return only valid JSON.`,
          });
          continue;
        }
        throw new Error(`LLM response is not valid JSON: ${response}`);
      }

      // 6. Validate against output schema
      const result = await outputSchema.safeParseAsync(jsonResponse);
      if (result.success) {
        return result.data;
      }

      if (attempt < maxRetries) {
        messages.push({ role: 'assistant', content: response });
        messages.push({
          role: 'user',
          content: `Validation failed: ${result.error.message}. Please correct and return valid JSON.`,
        });
      } else {
        throw new Error(
          `Schema validation failed after ${maxRetries + 1} attempts: ${result.error.message}`
        );
      }
    }

    // Unreachable, but TypeScript needs it
    throw new Error('Unexpected end of retry loop');
  };

  handler.inputSchema = inputSchema as unknown as z.ZodSchema<z.infer<TInput>>;
  return handler;
};
