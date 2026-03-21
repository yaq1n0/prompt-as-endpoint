/**
 * End-to-end tests for the demo server.
 *
 * Run with: npm run test
 */

import type { ServerType } from '@hono/node-server';
import { serve } from '@hono/node-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, HONO_PORT, OLLAMA_BASE_URL, OLLAMA_MODEL } from './server';

const TEST_PORT = HONO_PORT + 1; // 8081, avoids clashing with a running dev server
const BASE_URL = `http://localhost:${TEST_PORT}`;

let server: ServerType;

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);
  return data as T;
}

// ─── Setup / teardown ─────────────────────────────────────────────────────────

beforeAll(async () => {
  // Verify Ollama is reachable before starting anything
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Ollama is not reachable at ${OLLAMA_BASE_URL} (${reason}).\n` +
        `Start it with: ollama serve\n` +
        `Then ensure the model is available: ollama pull ${OLLAMA_MODEL}`,
      { cause: err }
    );
  }

  // Start the Hono app on the test port
  await new Promise<void>(resolve => {
    server = serve({ fetch: app.fetch, port: TEST_PORT }, () => resolve());
  });
}, 10_000);

afterAll(() => {
  server?.close();
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('POST /greet', () => {
  it('returns a typed greeting for Ada Lovelace', async () => {
    const result = await post<{
      peopleGreeted: number;
      greetingTitle: string;
      greetingNotes?: string;
    }>('/greet', { firstName: 'Ada', lastName: 'Lovelace' });

    expect(typeof result.peopleGreeted).toBe('number');
    expect(typeof result.greetingTitle).toBe('string');
    expect(result.greetingTitle.length).toBeGreaterThan(0);
    if (result.greetingNotes !== undefined) {
      expect(typeof result.greetingNotes).toBe('string');
    }
  }, 60_000);
});

describe('POST /cover-letter', () => {
  it('returns a cover letter with strengths and fit score', async () => {
    const result = await post<{
      coverLetter: string;
      keyStrengths: string[];
      estimatedFitScore: number;
    }>('/cover-letter', {
      candidateName: 'Ada Lovelace',
      cv: 'Software engineer with 4 years TypeScript/Node.js experience.',
      jobTitle: 'Senior Backend Engineer',
      jobDescription:
        'We need a senior backend engineer with Node.js experience.',
    });

    expect(typeof result.coverLetter).toBe('string');
    expect(result.coverLetter.length).toBeGreaterThan(50);
    expect(Array.isArray(result.keyStrengths)).toBe(true);
    expect(result.keyStrengths.length).toBeGreaterThan(0);
    expect(typeof result.estimatedFitScore).toBe('number');
    expect(result.estimatedFitScore).toBeGreaterThanOrEqual(0);
    expect(result.estimatedFitScore).toBeLessThanOrEqual(10);
  }, 60_000);
});

describe('POST /annotate-job', () => {
  it('annotates a fully-remote senior role correctly', async () => {
    const result = await post<{
      seniorityLevel: string;
      isRemote: boolean;
      requiredSkills: string[];
      yearsExperience: number | null;
      summary: string;
    }>('/annotate-job', {
      title: 'Staff Engineer — Infrastructure',
      company: 'Voltex AI',
      description:
        'Voltex AI seeks a Staff Engineer to lead the infrastructure platform team. ' +
        '8+ years of experience required. Deep Kubernetes, Terraform, and AWS expertise needed. ' +
        'Fully remote, global team.',
    });

    expect(['senior', 'lead']).toContain(result.seniorityLevel);
    expect(result.isRemote).toBe(true);
    expect(Array.isArray(result.requiredSkills)).toBe(true);
    expect(result.requiredSkills.length).toBeGreaterThan(0);
    expect(typeof result.summary).toBe('string');
  }, 60_000);

  it('annotates an in-office junior role correctly', async () => {
    const result = await post<{
      seniorityLevel: string;
      isRemote: boolean;
      requiredSkills: string[];
      yearsExperience: number | null;
      summary: string;
    }>('/annotate-job', {
      title: 'Junior Frontend Developer',
      company: 'FinchApp',
      description:
        "We're looking for a junior frontend developer. " +
        "You'll work with React and TypeScript. No prior professional experience required. " +
        'Office in London, 3 days/week required.',
    });

    expect(result.seniorityLevel).toBe('junior');
    expect(result.isRemote).toBe(false);
    expect(Array.isArray(result.requiredSkills)).toBe(true);
  }, 60_000);
});

describe('parallel annotation (fan-out pattern)', () => {
  it('annotates multiple jobs concurrently and all succeed', async () => {
    const jobs = [
      {
        title: 'Backend Engineer (Python)',
        company: 'ClearRoute',
        description:
          'ClearRoute is hiring a backend engineer. 3-5 years experience with Python and SQL. Remote-friendly.',
      },
      {
        title: 'iOS Developer',
        company: 'NestHealth',
        description:
          'NestHealth seeks an iOS Developer with 5+ years Swift experience. Must work from NYC office 5 days a week.',
      },
    ];

    const results = await Promise.all(
      jobs.map(job =>
        post<{ seniorityLevel: string; isRemote: boolean }>(
          '/annotate-job',
          job
        )
      )
    );

    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(typeof r.seniorityLevel).toBe('string');
      expect(typeof r.isRemote).toBe('boolean');
    }

    // NestHealth is in-office
    expect(results[1]!.isRemote).toBe(false);
  }, 120_000);
});
