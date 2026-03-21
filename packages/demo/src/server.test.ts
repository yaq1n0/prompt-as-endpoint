/**
 * End-to-end tests for the demo server.
 *
 * Run with: npm run test
 */

import type { ServerType } from '@hono/node-server';
import { serve } from '@hono/node-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, HONO_PORT, OLLAMA_BASE_URL, OLLAMA_MODEL } from './server';
import { createClient } from './http';
import { GREET_INPUT, type GreetOutput } from './fixtures/greet';
import {
  COVER_LETTER_INPUT,
  type CoverLetterOutput,
} from './fixtures/cover-letter';
import {
  jobByCompany,
  type JobAnnotation,
} from './fixtures/annotate-jobs';

const TEST_PORT = HONO_PORT + 1; // 8081, avoids clashing with a running dev server
const { post } = createClient(`http://localhost:${TEST_PORT}`);

let server: ServerType;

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
    const result = await post<GreetOutput>('/greet', GREET_INPUT);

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
    const result = await post<CoverLetterOutput>(
      '/cover-letter',
      COVER_LETTER_INPUT
    );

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
    const voltex = jobByCompany('Voltex AI');
    const result = await post<JobAnnotation>('/annotate-job', {
      title: voltex.title,
      company: voltex.company,
      description: voltex.description,
    });

    expect(['senior', 'lead']).toContain(result.seniorityLevel);
    expect(result.isRemote).toBe(true);
    expect(Array.isArray(result.requiredSkills)).toBe(true);
    expect(result.requiredSkills.length).toBeGreaterThan(0);
    expect(typeof result.summary).toBe('string');
  }, 60_000);

  it('annotates an in-office junior role correctly', async () => {
    const finch = jobByCompany('FinchApp');
    const result = await post<JobAnnotation>('/annotate-job', {
      title: finch.title,
      company: finch.company,
      description: finch.description,
    });

    expect(result.seniorityLevel).toBe('junior');
    expect(result.isRemote).toBe(false);
    expect(Array.isArray(result.requiredSkills)).toBe(true);
  }, 60_000);
});

describe('parallel annotation (fan-out pattern)', () => {
  it('annotates multiple jobs concurrently and all succeed', async () => {
    const jobs = [jobByCompany('ClearRoute'), jobByCompany('NestHealth')];

    const results = await Promise.all(
      jobs.map(job =>
        post<JobAnnotation>('/annotate-job', {
          title: job.title,
          company: job.company,
          description: job.description,
        })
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
