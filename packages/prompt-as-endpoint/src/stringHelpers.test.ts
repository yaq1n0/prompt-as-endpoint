import { describe, expect, it } from 'vitest';
import { namedLenientFormat } from './stringHelpers';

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
  ])('should handle $description', ({ input, params, expected }) => {
    expect(namedLenientFormat(input, params)).toBe(expected);
  });

  it('should only match word characters in placeholder names', () => {
    // Test non-word characters in placeholder names
    expect(
      namedLenientFormat('Hello {name-test}', { 'name-test': 'John' })
    ).toBe('Hello {name-test}');

    expect(
      namedLenientFormat('Price: ${price} and {tax.rate}%', {
        price: '100',
        'tax.rate': '8.5',
      })
    ).toBe('Price: $100 and {tax.rate}%');

    expect(
      namedLenientFormat('Contact: {email@domain} or {phone#}', {
        'email@domain': 'test@example.com',
        'phone#': '555-1234',
      })
    ).toBe('Contact: {email@domain} or {phone#}');
  });

  it('should handle malformed placeholders gracefully', () => {
    expect(
      namedLenientFormat('Hello {name} {age world', { name: 'John', age: '25' })
    ).toBe('Hello John {age world');

    expect(
      namedLenientFormat('Hello {name} {123} world', { name: 'John' })
    ).toBe('Hello John {123} world');
  });
});
