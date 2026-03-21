/**
 * Demo CLI for prompt-as-endpoint.
 *
 * Usage: npm run demo <case>
 * Cases: greet | cover-letter | annotate-jobs
 *
 * Requires the demo server to be running: npm run dev
 */

import { createClient } from './http';
import { HONO_PORT } from './server';
import { GREET_INPUT, type GreetOutput } from './fixtures/greet';
import {
  COVER_LETTER_INPUT,
  type CoverLetterOutput,
} from './fixtures/cover-letter';
import {
  JOB_POSTINGS,
  type JobAnnotation,
  type AnnotatedJob,
} from './fixtures/annotate-jobs';

const { post } = createClient(`http://localhost:${HONO_PORT}`);

// ─── Case runners ────────────────────────────────────────────────────────────

async function runGreet() {
  console.log('Case: greet');
  console.log(`Input: ${JSON.stringify(GREET_INPUT)}\n`);

  const result = await post<GreetOutput>('/greet', GREET_INPUT);

  console.log('Output (typed):');
  console.log(`  peopleGreeted:  ${result.peopleGreeted}`);
  console.log(`  greetingTitle:  ${result.greetingTitle}`);
  if (result.greetingNotes) {
    console.log(`  greetingNotes:  ${result.greetingNotes}`);
  }
}

async function runCoverLetter() {
  console.log('Case: cover-letter');
  console.log(
    `Input: ${COVER_LETTER_INPUT.candidateName} applying for ${COVER_LETTER_INPUT.jobTitle}\n`
  );

  const result = await post<CoverLetterOutput>(
    '/cover-letter',
    COVER_LETTER_INPUT
  );

  console.log('Output (typed):');
  console.log(`  estimatedFitScore: ${result.estimatedFitScore}/10`);
  console.log(`  keyStrengths:`);
  for (const strength of result.keyStrengths) {
    console.log(`    - ${strength}`);
  }
  console.log(`\n  coverLetter:\n`);
  for (const line of result.coverLetter.split('\n')) {
    console.log(`    ${line}`);
  }
}

async function runAnnotateJobs() {
  console.log('Case: annotate-jobs');
  console.log(
    `Annotating ${JOB_POSTINGS.length} job postings in parallel...\n`
  );

  const annotationResults = await Promise.all(
    JOB_POSTINGS.map(job =>
      post<JobAnnotation>('/annotate-job', {
        title: job.title,
        company: job.company,
        description: job.description,
      })
    )
  );

  const annotatedJobs: AnnotatedJob[] = JOB_POSTINGS.map((job, i) => ({
    ...job,
    annotation: annotationResults[i]!,
  }));

  console.log('Annotated job postings:\n');
  for (const job of annotatedJobs) {
    const a = job.annotation;
    console.log(`  [${job.id}] ${job.title} @ ${job.company}`);
    console.log(
      `    Seniority:  ${a.seniorityLevel}  |  Remote: ${a.isRemote ? 'yes' : 'no'}  |  Experience: ${a.yearsExperience != null ? `${a.yearsExperience}y` : 'not specified'}`
    );
    console.log(`    Skills:     ${a.requiredSkills.join(', ')}`);
    console.log(`    Summary:    ${a.summary}`);
    console.log();
  }

  const remoteAndSenior = annotatedJobs.filter(
    j =>
      j.annotation.isRemote &&
      (j.annotation.seniorityLevel === 'senior' ||
        j.annotation.seniorityLevel === 'lead')
  );

  console.log(
    `  → ${remoteAndSenior.length} remote senior/lead role(s) found:`
  );
  for (const job of remoteAndSenior) {
    console.log(`    - ${job.title} @ ${job.company} (${job.applicationUrl})`);
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const CASES: Record<string, () => Promise<void>> = {
  greet: runGreet,
  'cover-letter': runCoverLetter,
  'annotate-jobs': runAnnotateJobs,
};

const caseArg = process.argv[2];

if (!caseArg || !CASES[caseArg]) {
  console.error(
    `Usage: npm run demo <case>\nAvailable cases: ${Object.keys(CASES).join(', ')}`
  );
  process.exit(1);
}

console.log(`\n${'─'.repeat(60)}`);
console.log(`prompt-as-endpoint demo — ${caseArg}`);
console.log(`${'─'.repeat(60)}\n`);

CASES[caseArg]!()
  .then(() => {
    console.log(`\n${'─'.repeat(60)}`);
  })
  .catch(err => {
    console.error('\nError:', err.message);
    console.error(
      'Make sure the demo server is running: npm run dev (in another terminal)'
    );
    process.exit(1);
  });
