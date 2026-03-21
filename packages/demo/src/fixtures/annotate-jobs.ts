export type JobPostingInput = {
  title: string;
  company: string;
  description: string;
};

export type JobAnnotation = {
  seniorityLevel: 'junior' | 'mid' | 'senior' | 'lead' | 'unknown';
  isRemote: boolean;
  requiredSkills: string[];
  yearsExperience: number | null;
  summary: string;
};

export type JobPosting = JobPostingInput & {
  id: string;
  postedAt: string;
  applicationUrl: string;
};

export type AnnotatedJob = JobPosting & { annotation: JobAnnotation };

export const JOB_POSTINGS: JobPosting[] = [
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

/** Look up a job posting by company name. */
export function jobByCompany(company: string): JobPosting {
  const job = JOB_POSTINGS.find(j => j.company === company);
  if (!job) throw new Error(`No fixture job for company "${company}"`);
  return job;
}
