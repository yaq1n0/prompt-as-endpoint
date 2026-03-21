export type CoverLetterInput = {
  candidateName: string;
  cv: string;
  jobTitle: string;
  jobDescription: string;
};

export type CoverLetterOutput = {
  coverLetter: string;
  keyStrengths: string[];
  estimatedFitScore: number;
};

export const SAMPLE_CV = `
Ada Lovelace — Software Engineer
Experience:
  - 4 years building TypeScript/Node.js backend services
  - Led migration of monolith to microservices (reduced p99 latency by 40%)
  - Open source contributor to popular Hono middleware ecosystem
  - Strong fundamentals in distributed systems, REST API design, and testing

Education: BSc Computer Science, University of Cambridge

Skills: TypeScript, Node.js, PostgreSQL, Redis, Docker, Kubernetes, Hono, Express
`.trim();

export const SAMPLE_JOB_DESCRIPTION = `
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

export const COVER_LETTER_INPUT: CoverLetterInput = {
  candidateName: 'Ada Lovelace',
  cv: SAMPLE_CV,
  jobTitle: 'Senior Backend Engineer — API Platform',
  jobDescription: SAMPLE_JOB_DESCRIPTION,
};
