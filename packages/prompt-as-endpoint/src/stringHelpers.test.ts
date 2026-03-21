import { describe, expect, it } from 'vitest';
import { extractJSON, namedLenientFormat } from './stringHelpers';

describe('namedLenientFormat', () => {
  it.each<{
    input: string;
    params: Record<string, string>;
    expected: string;
    description: string;
  }>([
    // Basic functionality
    {
      input: 'Hello {name}',
      params: { name: 'John' },
      expected: 'Hello John',
      description: 'single named placeholder',
    },
    {
      input: 'Hello {name}, you are {age} years old',
      params: { name: 'John', age: '25' },
      expected: 'Hello John, you are 25 years old',
      description: 'multiple named placeholders',
    },
    // Edge cases with missing keys
    {
      input: 'Hello {name}, you are {age} years old',
      params: { name: 'John' },
      expected: 'Hello John, you are {age} years old',
      description: 'missing key (leaves placeholder)',
    },
    {
      input: '{first} {middle} {last}',
      params: { first: 'John', last: 'Doe' },
      expected: 'John {middle} Doe',
      description: 'mixed existing and missing keys',
    },
    // Empty cases
    {
      input: 'Hello {name}',
      params: {},
      expected: 'Hello {name}',
      description: 'empty params object',
    },
    {
      input: '',
      params: { name: 'John' },
      expected: '',
      description: 'empty string input',
    },
    {
      input: 'Hello world',
      params: { name: 'John' },
      expected: 'Hello world',
      description: 'input with no placeholders',
    },
    // Special cases
    {
      input: '{name} and {name} are friends',
      params: { name: 'Alice' },
      expected: 'Alice and Alice are friends',
      description: 'duplicate placeholders',
    },
    {
      input: 'User {user_id} has {total_2} items',
      params: { user_id: '123', total_2: '5' },
      expected: 'User 123 has 5 items',
      description: 'keys with underscores and numbers',
    },
    {
      input: '{Name} vs {name}',
      params: { Name: 'John', name: 'jane' },
      expected: 'John vs jane',
      description: 'case-sensitive keys',
    },
    // Non-word characters in placeholder names
    {
      input: 'Hello {name-test}',
      params: { 'name-test': 'John' },
      expected: 'Hello {name-test}',
      description: 'hyphen in placeholder name (not matched)',
    },
    {
      input: 'Price: ${price} and {tax.rate}%',
      params: { price: '100', 'tax.rate': '8.5' },
      expected: 'Price: $100 and {tax.rate}%',
      description: 'dot in placeholder name (not matched)',
    },
    {
      input: 'Contact: {email@domain} or {phone#}',
      params: { 'email@domain': 'test@example.com', 'phone#': '555-1234' },
      expected: 'Contact: {email@domain} or {phone#}',
      description: 'special chars in placeholder name (not matched)',
    },
    // Malformed placeholders
    {
      input: 'Hello {name} {age world',
      params: { name: 'John', age: '25' },
      expected: 'Hello John {age world',
      description: 'unclosed placeholder (ignored)',
    },
    {
      input: 'Hello {name} {123} world',
      params: { name: 'John' },
      expected: 'Hello John {123} world',
      description: 'numeric-only placeholder name (not matched)',
    },
  ])('should handle $description', ({ input, params, expected }) => {
    expect(namedLenientFormat(input, params)).toBe(expected);
  });
});

describe('extractJSON', () => {
  it.each<{ input: string; expected: string; description: string }>([
    {
      input: '{"key": "value"}',
      expected: '{"key": "value"}',
      description: 'plain JSON as-is',
    },
    {
      input: '```json\n{"key": "value"}\n```',
      expected: '{"key": "value"}',
      description: 'strips ```json fences',
    },
    {
      input: '```\n{"key": "value"}\n```',
      expected: '{"key": "value"}',
      description: 'strips ``` fences without language tag',
    },
    {
      input: '  {"key": "value"}  ',
      expected: '{"key": "value"}',
      description: 'trims whitespace',
    },
    {
      input: 'Here\'s the JSON:\n```json\n{"key": "value"}\n```',
      expected: '{"key": "value"}',
      description: 'handles preamble text before code fence',
    },
  ])('should handle $description', ({ input, expected }) => {
    expect(extractJSON(input)).toBe(expected);
  });
});
