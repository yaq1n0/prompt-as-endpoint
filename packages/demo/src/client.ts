/**
 * Demo client for prompt-as-endpoint.
 *
 * Usage: npm run demo <case>
 * Cases: greet | cover-letter | annotate-jobs
 *
 * Requires the demo server to be running: npm run dev
 */

import { HONO_PORT } from './server';

const BASE_URL = `http://localhost:${HONO_PORT}`;

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${JSON.stringify(data)}`);
  }
  return data as T;
}

// ─── Case: greet ─────────────────────────────────────────────────────────────

type GreetOutput = {
  peopleGreeted: number;
  greetingTitle: string;
  greetingNotes?: string;
};

async function runGreet() {
  console.log('Case: greet');
  console.log('Input: { firstName: "Ada", lastName: "Lovelace" }\n');

  const result = await post<GreetOutput>('/greet', {
    firstName: 'Ada',
    lastName: 'Lovelace',
  });

  console.log('Output (typed):');
  console.log(`  peopleGreeted:  ${result.peopleGreeted}`);
  console.log(`  greetingTitle:  ${result.greetingTitle}`);
  if (result.greetingNotes) {
    console.log(`  greetingNotes:  ${result.greetingNotes}`);
  }
}

// ─── Case: cover-letter ───────────────────────────────────────────────────────

type CoverLetterOutput = {
  coverLetter: string;
  keyStrengths: string[];
  estimatedFitScore: number;
};

const SAMPLE_CV = `
Ada Lovelace — Software Engineer
Experience:
  - 4 years building TypeScript/Node.js backend services
  - Led migration of monolith to microservices (reduced p99 latency by 40%)
  - Open source contributor to popular Hono middleware ecosystem
  - Strong fundamentals in distributed systems, REST API design, and testing

Education: BSc Computer Science, University of Cambridge

Skills: TypeScript, Node.js, PostgreSQL, Redis, Docker, Kubernetes, Hono, Express
`.trim();

const SAMPLE_JOB_DESCRIPTION = `
Senior Backend Engineer — API Platform

We are looking for a senior engineer to join our platform team, responsible for
the core API infrastructure serving 50M+ requests per day.

Requirements:
  - 4+ years professional experience with Node.js and TypeScript
  - Experience designing and scaling REST APIs
  - Familiarity with microservices architecture and container orchestration
  - Strong written communication skills for async-first team

Nice to have:
  - Open source contributions
  - Experience with Hono or similar lightweight frameworks
  - PostgreSQL performance tuning experience

Location: Remote (EU/UK preferred)
`.trim();

async function runCoverLetter() {
  console.log('Case: cover-letter');
  console.log('Input: Ada Lovelace applying for Senior Backend Engineer\n');

  const result = await post<CoverLetterOutput>('/cover-letter', {
    candidateName: 'Ada Lovelace',
    cv: SAMPLE_CV,
    jobTitle: 'Senior Backend Engineer — API Platform',
    jobDescription: SAMPLE_JOB_DESCRIPTION,
  });

  console.log('Output (typed):');
  console.log(`  estimatedFitScore: ${result.estimatedFitScore}/10`);
  console.log(`  keyStrengths:`);
  for (const strength of result.keyStrengths) {
    console.log(`    - ${strength}`);
  }
  console.log(`\n  coverLetter:\n`);
  // Indent each line of the cover letter
  for (const line of result.coverLetter.split('\n')) {
    console.log(`    ${line}`);
  }
}

// ─── Case: annotate-jobs ──────────────────────────────────────────────────────

type JobPosting = {
  id: string;
  title: string;
  company: string;
  description: string;
  postedAt: string;
  applicationUrl: string;
};

type JobAnnotation = {
  seniorityLevel: 'junior' | 'mid' | 'senior' | 'lead' | 'unknown';
  isRemote: boolean;
  requiredSkills: string[];
  yearsExperience: number | null;
  summary: string;
};

type AnnotatedJob = JobPosting & { annotation: JobAnnotation };

const JOB_POSTINGS: JobPosting[] = [
  {
    id: 'job-001',
    title: 'Junior Frontend Developer',
    company: 'FinchApp',
    postedAt: '2024-03-15',
    applicationUrl: 'https://finchapp.io/jobs/frontend-junior',
    description: `
We're looking for a junior frontend developer to join our growing team.
You'll work with React and TypeScript on our consumer-facing app.
No prior professional experience required — we love new grads!
Mentorship provided. Office in London, 3 days/week required.
    `.trim(),
  },
  {
    id: 'job-002',
    title: 'Staff Engineer — Infrastructure',
    company: 'Voltex AI',
    postedAt: '2024-03-14',
    applicationUrl: 'https://voltex.ai/careers/staff-infra',
    description: `
Voltex AI seeks a Staff Engineer to lead the infrastructure platform team.
You will define the technical direction for our cloud infrastructure serving
100M+ events/day. 8+ years of experience required, including 2+ years in a
tech lead or staff role. Deep Kubernetes, Terraform, and AWS expertise needed.
Fully remote, global team.
    `.trim(),
  },
  {
    id: 'job-003',
    title: 'Backend Engineer (Python)',
    company: 'ClearRoute',
    postedAt: '2024-03-13',
    applicationUrl: 'https://clearroute.io/jobs/backend',
    description: `
ClearRoute is hiring a backend engineer to build our data pipeline infrastructure.
3-5 years experience with Python and SQL. Familiarity with dbt, Airflow, or
similar tools preferred. Remote-friendly with optional office in Berlin.
    `.trim(),
  },
  {
    id: 'job-004',
    title: 'iOS Developer',
    company: 'NestHealth',
    postedAt: '2024-03-12',
    applicationUrl: 'https://nesthealth.com/careers/ios',
    description: `
NestHealth is seeking an experienced iOS Developer to own our mobile app.
5+ years Swift experience, including SwiftUI. Experience shipping apps with
100k+ users. Must be able to work from our NYC office 5 days a week.
    `.trim(),
  },
  {
    id: 'job-005',
    title: 'ML Engineer',
    company: 'Performa Labs',
    postedAt: '2024-03-11',
    applicationUrl: 'https://performlabs.com/jobs/mle',
    description: `
Performa Labs is building the next generation of real-time recommendation systems.
We need an ML Engineer with 4+ years experience in Python, PyTorch, and ML Ops.
Familiarity with feature stores (Feast or similar) and distributed training
(Ray, Horovod) is a big plus. Hybrid role — 2 days/week in San Francisco.
    `.trim(),
  },
];

async function runAnnotateJobs() {
  console.log('Case: annotate-jobs');
  console.log(
    `Annotating ${JOB_POSTINGS.length} job postings in parallel...\n`
  );

  // Fan out: call /annotate-job for each posting concurrently
  const annotationResults = await Promise.all(
    JOB_POSTINGS.map(job =>
      post<JobAnnotation>('/annotate-job', {
        title: job.title,
        company: job.company,
        description: job.description,
      })
    )
  );

  // Post-process: zip annotations back onto the original objects
  const annotatedJobs: AnnotatedJob[] = JOB_POSTINGS.map((job, i) => ({
    ...job,
    annotation: annotationResults[i]!,
  }));

  // Display results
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

  // Example of downstream use: filter to remote senior+ roles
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

// ─── Entry point ──────────────────────────────────────────────────────────────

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
