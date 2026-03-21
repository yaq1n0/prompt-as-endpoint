import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockedFunction,
} from 'vitest';
import { z } from 'zod';
import { createEndpointHandler } from './createEndpointHandler';
import { buildUserMessage, LLMCall, LLMMessage } from './models';

describe('createEndpointHandler', () => {
  const inputSchema = z.object({
    firstName: z.string(),
    lastName: z.string().optional(),
  });

  const outputSchema = z.object({
    peopleGreeted: z.number(),
    greetingTitle: z.string(),
    greetingNotes: z.string().optional(),
  });

  const mockLLMCall: MockedFunction<LLMCall> = vi.fn();

  beforeEach(vi.resetAllMocks);

  it('should create a handler that formats prompt and validates response', async () => {
    const mockResponse = JSON.stringify({
      peopleGreeted: 1,
      greetingTitle: 'Hello John Doe',
      greetingNotes: "Nice weather we're having",
    });

    mockLLMCall.mockResolvedValue(mockResponse);

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName} {lastName}',
      call: mockLLMCall,
    });

    const result = await handler({ firstName: 'John', lastName: 'Doe' });

    expect(mockLLMCall).toHaveBeenCalledWith([
      { role: 'user', content: 'Greet John Doe' },
    ]);
    expect(result).toEqual({
      peopleGreeted: 1,
      greetingTitle: 'Hello John Doe',
      greetingNotes: "Nice weather we're having",
    });
  });

  it('should include system prompt as a separate message', async () => {
    const mockResponse = JSON.stringify({
      peopleGreeted: 1,
      greetingTitle: 'Hello John',
    });

    mockLLMCall.mockResolvedValue(mockResponse);

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName}',
      call: mockLLMCall,
      systemPrompt: 'You are a greeter. Always return valid JSON.',
    });

    await handler({ firstName: 'John' });

    expect(mockLLMCall).toHaveBeenCalledWith([
      {
        role: 'system',
        content: 'You are a greeter. Always return valid JSON.',
      },
      { role: 'user', content: 'Greet John' },
    ]);
  });

  it('should handle optional fields in response', async () => {
    const mockResponse = JSON.stringify({
      peopleGreeted: 1,
      greetingTitle: 'Hello John',
    });

    mockLLMCall.mockResolvedValue(mockResponse);

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName}',
      call: mockLLMCall,
    });

    const result = await handler({ firstName: 'John' });

    expect(result).toEqual({
      peopleGreeted: 1,
      greetingTitle: 'Hello John',
    });
  });

  it('should preserve unmatched placeholders in prompt', async () => {
    const schema = z.object({
      firstName: z.string(),
      lastName: z.string(),
    });

    const mockResponse = JSON.stringify({
      peopleGreeted: 1,
      greetingTitle: 'Hello John Doe',
    });

    mockLLMCall.mockResolvedValue(mockResponse);

    const handler = createEndpointHandler({
      inputSchema: schema,
      outputSchema,
      prompt: 'Greet {firstName} {lastName} from {city}',
      call: mockLLMCall,
    });

    await handler({ firstName: 'John', lastName: 'Doe' });

    const calledMessages = mockLLMCall.mock.calls[0]![0] as LLMMessage[];
    expect(calledMessages[0]!.content).toBe('Greet John Doe from {city}');
  });

  it('should strip code fences from LLM response', async () => {
    const mockResponse =
      '```json\n{"peopleGreeted": 1, "greetingTitle": "Hello John"}\n```';

    mockLLMCall.mockResolvedValue(mockResponse);

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName}',
      call: mockLLMCall,
    });

    const result = await handler({ firstName: 'John' });

    expect(result).toEqual({
      peopleGreeted: 1,
      greetingTitle: 'Hello John',
    });
  });

  it('should throw error when LLM response is not valid JSON', async () => {
    mockLLMCall.mockResolvedValue('This is not JSON');

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName}',
      call: mockLLMCall,
    });

    await expect(handler({ firstName: 'John' })).rejects.toThrow(
      'LLM response is not valid JSON: This is not JSON'
    );
  });

  it('should throw error when LLM response does not match schema', async () => {
    mockLLMCall.mockResolvedValue(JSON.stringify({ wrongField: 'value' }));

    const handler = createEndpointHandler({
      inputSchema,
      outputSchema,
      prompt: 'Greet {firstName}',
      call: mockLLMCall,
    });

    await expect(handler({ firstName: 'John' })).rejects.toThrow(
      /Schema validation failed/
    );
  });

  it('should work with different schema types', async () => {
    const calcInput = z.object({ operation: z.string() });
    const calcOutput = z.object({
      result: z.number(),
      message: z.string(),
    });

    mockLLMCall.mockResolvedValue(
      JSON.stringify({ result: 42, message: 'The answer is 42' })
    );

    const handler = createEndpointHandler({
      inputSchema: calcInput,
      outputSchema: calcOutput,
      prompt: 'Calculate {operation}',
      call: mockLLMCall,
    });

    const result = await handler({ operation: '2 + 2' });
    expect(result).toEqual({ result: 42, message: 'The answer is 42' });
  });

  describe('retry with Zod error feedback', () => {
    it('should retry on schema validation failure and succeed on second attempt', async () => {
      const badResponse = JSON.stringify({ wrongField: 'value' });
      const goodResponse = JSON.stringify({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });

      mockLLMCall
        .mockResolvedValueOnce(badResponse)
        .mockResolvedValueOnce(goodResponse);

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
        maxRetries: 1,
      });

      const result = await handler({ firstName: 'John' });
      expect(result).toEqual({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });
      expect(mockLLMCall).toHaveBeenCalledTimes(2);

      // Verify the retry included the error context: user, assistant(bad), user(error feedback)
      const secondCallMessages = mockLLMCall.mock.calls[1]![0] as LLMMessage[];
      expect(secondCallMessages).toHaveLength(3);
      expect(secondCallMessages[1]!.role).toBe('assistant');
      expect(secondCallMessages[1]!.content).toBe(badResponse);
      expect(secondCallMessages[2]!.role).toBe('user');
      expect(secondCallMessages[2]!.content).toContain('Validation failed');
    });

    it('should retry on invalid JSON and succeed on second attempt', async () => {
      const badResponse = 'not json';
      const goodResponse = JSON.stringify({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });

      mockLLMCall
        .mockResolvedValueOnce(badResponse)
        .mockResolvedValueOnce(goodResponse);

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
        maxRetries: 1,
      });

      const result = await handler({ firstName: 'John' });
      expect(result).toEqual({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });
      expect(mockLLMCall).toHaveBeenCalledTimes(2);
    });

    it('should throw after exhausting all retries', async () => {
      const badResponse = JSON.stringify({ wrongField: 'value' });

      mockLLMCall.mockResolvedValue(badResponse);

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
        maxRetries: 2,
      });

      await expect(handler({ firstName: 'John' })).rejects.toThrow(
        /Schema validation failed after 3 attempts/
      );
      expect(mockLLMCall).toHaveBeenCalledTimes(3);
    });

    it('should not retry when maxRetries is 0 (default)', async () => {
      mockLLMCall.mockResolvedValue(JSON.stringify({ wrongField: 'value' }));

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
      });

      await expect(handler({ firstName: 'John' })).rejects.toThrow(
        /Schema validation failed/
      );
      expect(mockLLMCall).toHaveBeenCalledTimes(1);
    });

    it('should use custom onInvalidJson callback message in retry', async () => {
      const badResponse = 'not json';
      const goodResponse = JSON.stringify({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });

      mockLLMCall
        .mockResolvedValueOnce(badResponse)
        .mockResolvedValueOnce(goodResponse);

      const onInvalidJson = vi
        .fn()
        .mockReturnValue(
          buildUserMessage({ content: 'Custom: fix your JSON' })
        );

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
        maxRetries: 1,
        onInvalidJson,
      });

      await handler({ firstName: 'John' });

      expect(onInvalidJson).toHaveBeenCalledOnce();
      expect(onInvalidJson).toHaveBeenCalledWith(badResponse);

      const secondCallMessages = mockLLMCall.mock.calls[1]![0] as LLMMessage[];
      expect(secondCallMessages[2]!.content).toBe('Custom: fix your JSON');
    });

    it('should use custom onInvalidType callback message in retry', async () => {
      const badResponse = JSON.stringify({ wrongField: 'value' });
      const goodResponse = JSON.stringify({
        peopleGreeted: 1,
        greetingTitle: 'Hello John',
      });

      mockLLMCall
        .mockResolvedValueOnce(badResponse)
        .mockResolvedValueOnce(goodResponse);

      const onInvalidType = vi
        .fn()
        .mockReturnValue(
          buildUserMessage({ content: 'Custom: fix your schema' })
        );

      const handler = createEndpointHandler({
        inputSchema,
        outputSchema,
        prompt: 'Greet {firstName}',
        call: mockLLMCall,
        maxRetries: 1,
        onInvalidType,
      });

      await handler({ firstName: 'John' });

      expect(onInvalidType).toHaveBeenCalledOnce();
      expect(onInvalidType.mock.calls[0]![0]).toBeInstanceOf(z.ZodError);

      const secondCallMessages = mockLLMCall.mock.calls[1]![0] as LLMMessage[];
      expect(secondCallMessages[2]!.content).toBe('Custom: fix your schema');
    });
  });
});
