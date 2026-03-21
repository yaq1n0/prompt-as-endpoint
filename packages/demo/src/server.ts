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
  buildUserMessage,
  createEndpointHandler,
  createOllamaCall,
} from 'prompt-as-endpoint';
import z from 'zod';

export const OLLAMA_MODEL = 'llama3.1:8b';
export const OLLAMA_BASE_URL = 'http://localhost:11434';
export const HONO_PORT = 8080;

const app = new Hono();

const ollamaLLMCall = createOllamaCall({ host: OLLAMA_BASE_URL }, OLLAMA_MODEL);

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
  onInvalidJson: () =>
    buildUserMessage({
      content:
        'Your response was not valid JSON. Return only a JSON object with fields: peopleGreeted (number), greetingTitle (string), greetingNotes (string, optional). No markdown, no explanation.',
    }),
  onInvalidType: (err: z.ZodError) =>
    buildUserMessage({
      content: `Validation error: ${err.message}\n\nReturn a JSON object with exactly: peopleGreeted (number), greetingTitle (string), greetingNotes (string, optional).`,
    }),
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
  onInvalidJson: () =>
    buildUserMessage({
      content:
        'Your response was not valid JSON. Return only a JSON object with fields: coverLetter (string), keyStrengths (string[]), estimatedFitScore (number 0–10). No markdown.',
    }),
  onInvalidType: (err: z.ZodError) =>
    buildUserMessage({
      content: `Validation error: ${err.message}\n\nRequired fields: coverLetter (string), keyStrengths (array of up to 5 strings), estimatedFitScore (number between 0 and 10).`,
    }),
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
  onInvalidJson: () =>
    buildUserMessage({
      content:
        'Your response was not valid JSON. Return only a JSON object with fields: seniorityLevel ("junior"|"mid"|"senior"|"lead"|"unknown"), isRemote (boolean), requiredSkills (string[]), yearsExperience (number|null), summary (string). No markdown.',
    }),
  onInvalidType: (err: z.ZodError) =>
    buildUserMessage({
      content: `Validation error: ${err.message}\n\nRequired fields: seniorityLevel (one of "junior", "mid", "senior", "lead", "unknown"), isRemote (boolean), requiredSkills (string[]), yearsExperience (number or null), summary (string).`,
    }),
});

// --- Routes ---
const bindRoute = <TInput extends z.ZodObject<z.ZodRawShape>>(
  path: string,
  inputSchema: TInput,
  handler: (input: z.infer<TInput>) => Promise<unknown>
) => {
  app.post(path, async c => {
    const parsed = inputSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.issues }, 400);
    return c.json(await handler(parsed.data));
  });
};

bindRoute('/greet', greetInputSchema, handleGreet);
bindRoute('/cover-letter', coverLetterInputSchema, handleCoverLetter);
bindRoute('/annotate-job', annotateJobInputSchema, handleAnnotateJob);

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
