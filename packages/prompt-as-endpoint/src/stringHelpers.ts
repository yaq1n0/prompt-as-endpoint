/**
 * Takes in a string and a record<string, string> and replaces the keys with the corresponding values
 * e.g. namedLenientFormat('Hello {name}', { name: 'John' }) => 'Hello John'
 */
export const namedLenientFormat = (
  input: string,
  params: Record<string, string>
): string => input.replace(/{(\w+)}/g, (match, key) => params[key] || match);

/**
 * Strip markdown code fences (```json ... ``` or ``` ... ```) from LLM output.
 * Handles preamble text before the fence (e.g. "Here's the JSON:\n```json\n{...}\n```")
 */
export const extractJSON = (response: string): string => {
  const fenceMatch = response.match(/```(?:json)?\s*\n([\s\S]*?)\n?```\s*$/);
  if (fenceMatch) return fenceMatch[1]!.trim();
  return response.trim();
};
