import type { EndpointDefinition } from '@/lib/mcp/server/build-server';
import type { McpToolSpec } from '@/lib/mcp/server/types';
import { brand } from '@/config/brand';
import {
  addApplicantNote,
  getPostingAnalytics,
  getPostingCredits,
  listApplicants,
  listMyPostings,
  searchTalentPool,
  setPostingLive,
  updateApplicantStatus,
} from '@/lib/mcp/tools/employer-core';
import { getArticle, searchArticles } from '@/lib/mcp/tools/candidate-content';
import { EMPLOYER_EXTENDED_TOOLS } from '@/lib/mcp/tools/employer-extended';
import { getPayInsights } from '@/lib/mcp/tools/candidate-search';

function forEmployers(tool: McpToolSpec): McpToolSpec {
  return { ...tool, auth: 'required' };
}

export const EMPLOYER_ENDPOINT: EndpointDefinition = {
  id: 'employer',
  title: `${brand.name} for Employers`,
  description: `Manage your Nurse Practitioner job postings, check performance, review applicants, and browse the visible Talent Pool on ${brand.name}.`,
  instructions: [
    `${brand.name} for Employers manages an employer account's job postings and applicants on ${brand.name}.`,
    'Never invent pay figures, applicants, or posting statistics. Report only what the tools return.',
    'List applicants and talent pool candidates strictly in the order returned. Never rank, score, or recommend candidates; hiring decisions belong to the employer.',
    'Only call set_posting_live, update_applicant_status, or add_applicant_note when the employer explicitly asks for that exact record.',
    'Payment, renewals, and candidate profile unlocks happen on the website. Never ask for payment card numbers in chat.',
  ].join('\n'),
  tools: [
    listMyPostings,
    getPostingAnalytics,
    setPostingLive,
    listApplicants,
    updateApplicantStatus,
    addApplicantNote,
    searchTalentPool,
    getPostingCredits,
    ...EMPLOYER_EXTENDED_TOOLS,
    forEmployers(getPayInsights),
    forEmployers(searchArticles),
    forEmployers(getArticle),
  ],
};
