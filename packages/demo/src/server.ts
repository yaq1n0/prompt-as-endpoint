/**
 * Demo server for prompt-as-endpoint.
 *
 * Prerequisites:
 *   - Ollama must be running locally (`ollama serve`)
 *   - The llama3.1:8b model must be available (`ollama pull llama3.1:8b`)
 *
 * Usage: npm run dev
 *
 * Requires Ollama to be running at the specified port and with the specified model ready.
 */

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import {
  createEndpointHandler,
  type LLMCall,
  type LLMMessage,
} from 'prompt-as-endpoint';
import z from 'zod';

export const OLLAMA_MODEL = 'llama3.1:8b';
export const OLLAMA_BASE_URL = 'http://localhost:11434';
export const HONO_PORT = 8080;

const app = new Hono();

const ollamaLLMCall: LLMCall = async (
  messages: LLMMessage[]
): Promise<string> => {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      stream: false,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama API error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as {
    message: { content: string };
  };
  if (!data.message?.content) {
    throw new Error('Ollama returned an empty response');
  }
  return data.message.content;
};

// --- Greet endpoint ---

const greetInputSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
});

const greetOutputSchema = z.object({
  peopleGreeted: z.number(),
  greetingTitle: z.string(),
  greetingNotes: z.string().optional(),
});

const handleGreet = createEndpointHandler({
  inputSchema: greetInputSchema,
  outputSchema: greetOutputSchema,
  prompt:
    'Greet {firstName} {lastName}. Respond with JSON only, no markdown. Include fields: peopleGreeted (number), greetingTitle (string), greetingNotes (string, optional).',
  call: ollamaLLMCall,
});

// --- Cover letter endpoint ---

const coverLetterInputSchema = z.object({
  candidateName: z.string(),
  cv: z.string(),
  jobTitle: z.string(),
  jobDescription: z.string(),
});

const coverLetterOutputSchema = z.object({
  coverLetter: z.string(),
  keyStrengths: z.array(z.string()),
  estimatedFitScore: z.number().min(0).max(10),
});

const handleCoverLetter = createEndpointHandler({
  inputSchema: coverLetterInputSchema,
  outputSchema: coverLetterOutputSchema,
  systemPrompt:
    'You are a professional career coach and cover letter writer. Always respond with valid JSON only, no markdown.',
  prompt: `Write a professional cover letter for {candidateName} applying for the role of {jobTitle}.

CV:
{cv}

Job Description:
{jobDescription}

Return JSON with fields:
- coverLetter (string): the full cover letter text
- keyStrengths (array of strings, max 5): top matching strengths
- estimatedFitScore (number 0-10): how well the candidate fits the role`,
  call: ollamaLLMCall,
  maxRetries: 1,
});

// --- Job annotation endpoint ---

const annotateJobInputSchema = z.object({
  title: z.string(),
  company: z.string(),
  description: z.string(),
});

const annotateJobOutputSchema = z.object({
  seniorityLevel: z.enum(['junior', 'mid', 'senior', 'lead', 'unknown']),
  isRemote: z.boolean(),
  requiredSkills: z.array(z.string()),
  yearsExperience: z.number().nullable(),
  summary: z.string(),
});

const handleAnnotateJob = createEndpointHandler({
  inputSchema: annotateJobInputSchema,
  outputSchema: annotateJobOutputSchema,
  systemPrompt:
    'You are a technical recruiter. Analyze job postings and extract structured data. Always respond with valid JSON only, no markdown.',
  prompt: `Analyze this job posting and extract structured information.

Title: {title}
Company: {company}

Description:
{description}

Return JSON with:
- seniorityLevel: one of "junior", "mid", "senior", "lead", "unknown"
- isRemote: boolean
- requiredSkills: array of skill strings (technologies, tools, languages)
- yearsExperience: number or null if not specified
- summary: 1-2 sentence plain English summary of the role`,
  call: ollamaLLMCall,
  maxRetries: 1,
});

// --- Routes ---
app.post('/greet', async c => {
  const parsed = handleGreet.inputSchema.safeParse(
    await c.req.json().catch(() => null)
  );
  if (!parsed.success) return c.json({ error: parsed.error.issues }, 400);
  return c.json(await handleGreet(parsed.data));
});
app.post('/cover-letter', async c => {
  const parsed = handleCoverLetter.inputSchema.safeParse(
    await c.req.json().catch(() => null)
  );
  if (!parsed.success) return c.json({ error: parsed.error.issues }, 400);
  return c.json(await handleCoverLetter(parsed.data));
});
app.post('/annotate-job', async c => {
  const parsed = handleAnnotateJob.inputSchema.safeParse(
    await c.req.json().catch(() => null)
  );
  if (!parsed.success) return c.json({ error: parsed.error.issues }, 400);
  return c.json(await handleAnnotateJob(parsed.data));
});

// --- Error handling ---
app.notFound(c => {
  return c.json(
    {
      error: 'Not Found',
      message: 'The requested endpoint does not exist',
    },
    404
  );
});

app.onError((err, c) => {
  console.error(`Error: ${err.message}`);
  return c.json(
    {
      error: 'Internal Server Error',
      message: err.message,
    },
    500
  );
});

export { app };

if (require.main === module) {
  serve({ fetch: app.fetch, port: HONO_PORT });
  console.log(`Hono Server running on http://localhost:${HONO_PORT}`);
  console.log(`  POST /greet         — simple greeting`);
  console.log(`  POST /cover-letter  — cover letter generation`);
  console.log(`  POST /annotate-job  — job posting annotation`);
  console.log(`\nRun demo cases with: npm run demo <case>`);
  console.log(`Cases: greet, cover-letter, annotate-jobs`);
}
