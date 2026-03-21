/**
 * Helper functions to create LLMCall functions for major providers
 */

import Anthropic, {
  ClientOptions as AnthropicClientOptions,
} from '@anthropic-ai/sdk';
import { Config, Ollama } from 'ollama';
import OpenAI, { ClientOptions as OpenAIClientOptions } from 'openai';
import type { LLMCall, LLMMessage } from './createEndpointHandler';

/** Creates an LLMCall that uses the OpenAI chat completions API */
export const createOpenAICall = (
  clientOrOptions: OpenAI | OpenAIClientOptions,
  model: string
): LLMCall => {
  const client =
    clientOrOptions instanceof OpenAI
      ? clientOrOptions
      : new OpenAI(clientOrOptions);

  return async (messages: LLMMessage[]): Promise<string> => {
    const response = await client.chat.completions.create({
      model,
      messages: messages.map(m => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      })),
    });
    const content = response.choices[0]?.message.content;
    if (!content) throw new Error('OpenAI returned an empty response');
    return content;
  };
};

/** Creates an LLMCall that uses the Ollama chat API */
export const createOllamaCall = (
  clientOrOptions: Ollama | Config,
  model: string
): LLMCall => {
  const client =
    clientOrOptions instanceof Ollama
      ? clientOrOptions
      : new Ollama(clientOrOptions);

  return async (messages: LLMMessage[]): Promise<string> => {
    const response = await client.chat({
      model,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      stream: false,
    });
    const content = response.message.content;
    if (!content) throw new Error('Ollama returned an empty response');
    return content;
  };
};

/** Creates an LLMCall that uses the Anthropic messages API */
export const createAnthropicCall = (
  clientOrOptions: Anthropic | AnthropicClientOptions,
  model: string,
  maxTokens: number
): LLMCall => {
  const client =
    clientOrOptions instanceof Anthropic
      ? clientOrOptions
      : new Anthropic(clientOrOptions);

  return async (messages: LLMMessage[]): Promise<string> => {
    const systemMessage = messages.find(m => m.role === 'system');
    const nonSystemMessages = messages.filter(m => m.role !== 'system');

    const response = await client.messages.create({
      model,
      max_tokens: maxTokens,
      ...(systemMessage && { system: systemMessage.content }),
      messages: nonSystemMessages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    });

    const textBlock = response.content.find(
      (c): c is Anthropic.TextBlock => c.type === 'text'
    );
    const text = textBlock?.text;
    if (!text) throw new Error('Anthropic returned an empty response');
    return text;
  };
};
