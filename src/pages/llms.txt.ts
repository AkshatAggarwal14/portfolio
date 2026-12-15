import type { APIRoute } from 'astro';
import cp from '../data/cp.json';
import { site } from '../data/site';

export const GET: APIRoute = ({ site: base }) => {
  const { title, company } = site.currentJob;
  const icpc = site.resume.achievements.find((item) => item.title.startsWith('ICPC'));
  const profiles = cp.platforms.map(({ name, url, rank, peak }) => {
    const result = name === 'LeetCode' ? rank : `${rank.replace('-star', '★')} (peak ${peak})`;
    return `- [${name}](${url}): ${result}.`;
  });
  if (icpc) profiles.unshift(`- [ICPC](${icpc.url}): Former ICPC regionalist (2023).`);

  const text = `# ${site.name}

> ${site.name} is a ${title} at ${company} in Bengaluru (Bangalore), India. He builds distributed systems and data platforms and has worked full-time in software engineering since June 2024.

## Engineering work

- [Experience and achievements](${new URL('/about/', base)}): Work at Intuit and Salesforce. At Intuit, Akshat built an event-driven pipeline that cut the time to onboard apps to Intuit Enterprise Suite from months to weeks.
- [A Missing PostgreSQL Index](${new URL('/blogs/a-missing-postgresql-index/', base)}): How Akshat diagnosed a sequential scan on a table with over 13 million rows and added an index without downtime.
- [Engineering blog](${new URL('/blogs/', base)}): PostgreSQL performance, authorization and production engineering.
- [Projects](${new URL('/projects/', base)}): Project descriptions and links to source code.
- [GitHub](https://github.com/AkshatAggarwal14): Public repositories and contributions.

## Education

- [NIT Hamirpur](${site.university.url}): Graduated in 2024 with a B.Tech in Computer Science and Engineering, a CGPA of 9.66/10, and a gold medal.

## Competitive programming

${profiles.join('\n')}
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
