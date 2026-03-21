/** Takes in a string and a record<string, string> and replaces the keys with the corresponding values
 * e.g. namedLenientFormat('Hello {name}', { name: 'John' }) => 'Hello John'
 */
export const namedLenientFormat = (
  input: string,
  params: Record<string, string>
): string => input.replace(/{(\w+)}/g, (match, key) => params[key] || match);
