/** The base content of an LLMMessage */
export type BaseMessageContent = {
  content: string;
};

/** A system message */
export type SystemMessage = {
  role: 'system';
} & BaseMessageContent;

/** A user message */
export type UserMessage = {
  role: 'user';
} & BaseMessageContent;

/** An assistant message */
export type AssistantMessage = {
  role: 'assistant';
} & BaseMessageContent;

/** Build a system message from content */
export const buildSystemMessage = (
  content: BaseMessageContent
): SystemMessage => ({
  role: 'system',
  ...content,
});

/** Build a user message from content */
export const buildUserMessage = (content: BaseMessageContent): UserMessage => ({
  role: 'user',
  ...content,
});

/** Build an assistent message from content */
export const buildAssistantMessage = (
  content: BaseMessageContent
): AssistantMessage => ({
  role: 'assistant',
  ...content,
});

/** A single message in an LLM conversation */
export type LLMMessage = SystemMessage | UserMessage | AssistantMessage;

/** A function that calls an LLM with a messages array and returns the response string */
export type LLMCall = (messages: LLMMessage[]) => Promise<string>;
