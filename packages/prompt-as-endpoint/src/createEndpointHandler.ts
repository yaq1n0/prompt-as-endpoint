/**
 * Core factory for turning a prompt template + Zod schemas into a
 * type-safe, validated endpoint handler that calls an LLM under the hood.
 */

import { z } from 'zod';
import {
  buildAssistantMessage,
  buildUserMessage,
  LLMCall,
  LLMMessage,
  UserMessage,
} from './models';
import { extractJSON, namedLenientFormat } from './stringHelpers';

// --- Hard coded constants ---
/** If unspecified, the number of times the handler will retry making the call */
const DEFAULT_MAX_RETRIES = 0;

/** If unspecified, the default function for getting the invalid JSON message */
const defaultOnInvalidJson = (_invalidJson: string) =>
  buildUserMessage({
    content: 'Your response is not valid JSON. Please return only valid JSON.',
  });

/** If unspecified, the default function for getting invalid type message */
const defaultOnInvalidType = (zodError: z.ZodError) =>
  buildUserMessage({
    content: `Validation failed: ${zodError.message}. Please correct and return valid JSON.`,
  });

// --- Types ---

/** Options for createEndpointHandler */
export type CreateEndpointHandlerOptions<
  TInput extends z.ZodObject<z.ZodRawShape>,
  TOutput extends z.ZodSchema,
> = {
  /** Zod object schema that validates and types the handler's input. Field names are used as template variable names in `prompt`. */
  inputSchema: TInput;
  /** Zod schema that the LLM's JSON response is parsed and validated against to produce the handler's return value. */
  outputSchema: TOutput;
  /** Prompt template with `{fieldName}` placeholders corresponding to `inputSchema` fields. Sent as the user message. */
  prompt: string;
  /** Provider-specific LLM call function. Use `createOpenAICall`, `createAnthropicCall`, or `createOllamaCall` from `providers`. */
  call: LLMCall;
} & CreateEndpointHandlerOptionals;

/** Optional options for createEndpointHandler */
type CreateEndpointHandlerOptionals = {
  /** (Optional) system prompt prepended to the conversation before the user message. */
  systemPrompt?: string;
  /** (Optional, Default=0) Number of times to retry after a JSON parse or schema validation failure. */
  maxRetries?: number;
  /** (Optional) Callback to get a custom message for when the LLM returns invalid JSON. */
  onInvalidJson?: (invalidJson: string) => UserMessage;
  /** (Optional) Callback to get a custom message for when the LLM fails schema validation. */
  onInvalidType?: (zodError: z.ZodError) => UserMessage;
};

/** A handler function returned by createEndpointHandler */
export type EndpointHandler<
  TInput extends z.ZodObject<z.ZodRawShape>,
  TOutput extends z.ZodSchema,
> = (input: z.infer<TInput>) => Promise<z.infer<TOutput>>;

// --- Internal helpers ---

/** Coerce all values to strings and substitute them into a `{named}` prompt template */
const interpolatePrompt = (
  template: string,
  data: Record<string, unknown>
): string => {
  const stringData: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    stringData[key] = String(value);
  }
  return namedLenientFormat(template, stringData);
};

/** Build the initial LLM messages array, prepending a system message if provided */
const buildMessages = (
  systemPrompt: string | undefined,
  userContent: string
): LLMMessage[] => {
  const messages: LLMMessage[] = [];
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  messages.push({ role: 'user', content: userContent });
  return messages;
};

// --- Public API ---

/** Create a type-safe endpoint handler from a prompt template, input/output Zod schemas, and an LLM call function */
export const createEndpointHandler = <
  TInput extends z.ZodObject<z.ZodRawShape>,
  TOutput extends z.ZodSchema,
>({
  outputSchema,
  prompt,
  call,
  systemPrompt,
  maxRetries = DEFAULT_MAX_RETRIES,
  onInvalidJson,
  onInvalidType,
}: CreateEndpointHandlerOptions<TInput, TOutput>): EndpointHandler<
  TInput,
  TOutput
> => {
  /**
   * Call the LLM, parse the JSON response, and validate against the output schema.
   * On failure, append error feedback to the conversation and retry up to maxRetries times.
   * Closes over call, outputSchema, maxRetries, onInvalidJson, onInvalidType.
   */
  const callWithRetries = async (
    messages: LLMMessage[]
  ): Promise<z.infer<TOutput>> => {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const response = await call(messages);

      // First make sure we've gotten valid JSON back
      let parsed: unknown;
      try {
        parsed = JSON.parse(extractJSON(response));
      } catch {
        // Early return if we've reached the max number of retries
        if (attempt >= maxRetries)
          throw new Error(`LLM response is not valid JSON: ${response}`);

        // Otherwise append error feedback to the conversation and retry
        messages.push(
          buildAssistantMessage({ content: response }),
          onInvalidJson
            ? onInvalidJson(response)
            : defaultOnInvalidJson(response)
        );
        continue;
      }

      // Then validate against the schema
      const result = await outputSchema.safeParseAsync(parsed);

      // Early return on success
      if (result.success) return result.data;

      // Early return if we've reached the max number of retries
      if (attempt >= maxRetries)
        throw new Error(
          `Schema validation failed after ${maxRetries + 1} attempts: ${result.error.message}`
        );

      // Otherwise append error feedback to the conversation and retry
      messages.push(
        buildAssistantMessage({ content: response }),
        onInvalidType
          ? onInvalidType(result.error)
          : defaultOnInvalidType(result.error)
      );
    }

    throw new Error('Unexpected end of retry loop');
  };

  const handler = async (input: z.infer<TInput>): Promise<z.infer<TOutput>> => {
    const populatedPrompt = interpolatePrompt(prompt, input);
    const messages = buildMessages(systemPrompt, populatedPrompt);
    return callWithRetries(messages);
  };

  return handler;
};
