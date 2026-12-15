/**
 * POST /api/jobs/[id]/track-view: the job page's view count, posted from the
 * visitor's browser (2026-11-21) once the visitor scrolls, taps or types on
 * the page (2026-12-16). A view counts, in jobs.human_view_count and as a
 * job_view_events row with is_bot false, only for a browser user agent that
 * sends { human: true, via }. Anything else on a live listing is recorded
 * with is_bot true and its reason, and counts nowhere. jobs.view_count is no
 * longer written.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
  prisma: { job: { updateMany: vi.fn(), findFirst: vi.fn() }, jobViewEvent: { create: vi.fn() } },
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: vi.fn().mockResolvedValue(null),
  RATE_LIMITS: { telemetry: { limit: 60, windowSeconds: 60 } },
}));

const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36';
/** One of the automated browsers of 2026-12-15: an ordinary user agent, no people signal. */
const AUTOMATED_CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36';
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)';
const PERSON_BODY = JSON.stringify({ human: true, via: 'scroll' });

interface Sent {
  userAgent?: string | null;
  body?: string | null;
  country?: string;
}

function req({ userAgent = BROWSER, body = PERSON_BODY, country = 'us' }: Sent = {}): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (userAgent) headers['user-agent'] = userAgent;
  if (country) headers['x-vercel-ip-country'] = country;
  return new Request('https://example.com/api/jobs/job-1/track-view', {
    method: 'POST',
    headers,
    ...(body === null ? {} : { body }),
  });
}
const params = () => Promise.resolve({ id: 'job-1' });

async function post(sent?: Sent) {
  const { POST } = await import('@/app/api/jobs/[id]/track-view/route');
  return POST(req(sent) as never, { params: params() } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 1 } as never);
  vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1' } as never);
  vi.mocked(prisma.jobViewEvent.create).mockResolvedValue({} as never);
});

describe('POST /api/jobs/[id]/track-view, a person', () => {
  it('counts the view in human_view_count only, for a live listing, and records it as a person', async () => {
    const res = await post();

    expect(await res.json()).toEqual({ success: true, counted: true });
    expect(prisma.job.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.job.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'job-1', isPublished: true }),
        data: { humanViewCount: { increment: 1 } },
      }),
    );
    // A person's row keeps the job id and the flag only: no user agent or
    // country, so counting a person still needs no consent.
    expect(prisma.jobViewEvent.create).toHaveBeenCalledWith({
      data: { jobId: 'job-1', isBot: false },
    });
  });

  it('accepts every interaction the page reports', async () => {
    for (const via of ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown']) {
      const res = await post({ body: JSON.stringify({ human: true, via }) });
      expect(await res.json()).toEqual({ success: true, counted: true });
    }
    expect(prisma.job.updateMany).toHaveBeenCalledTimes(5);
  });

  it('records no event for a job that is not a live listing', async () => {
    vi.mocked(prisma.job.updateMany).mockResolvedValue({ count: 0 } as never);
    const res = await post();
    expect(await res.json()).toEqual({ success: false, reason: 'job_not_found' });
    expect(prisma.jobViewEvent.create).not.toHaveBeenCalled();
  });

  it('a bot\'s row keeps 512 characters of the user agent and only a two-letter country; a person\'s keeps neither', async () => {
    const longAgent = `${BROWSER} ${'x'.repeat(600)}`;
    vi.mocked(prisma.job.findFirst).mockResolvedValue({ id: 'job-1' } as never);
    // No people signal: recorded as a bot, with the evidence.
    await post({ userAgent: longAgent, country: 'USA', body: '{}' });
    const { data: bot } = vi.mocked(prisma.jobViewEvent.create).mock.calls[0][0] as { data: { userAgent: string; country: string | null; isBot: boolean } };
    expect(bot.isBot).toBe(true);
    expect(bot.userAgent).toBe(longAgent.slice(0, 512));
    expect(bot.country).toBeNull();

    vi.mocked(prisma.jobViewEvent.create).mockClear();
    await post({ userAgent: longAgent, country: 'US' });
    const { data: person } = vi.mocked(prisma.jobViewEvent.create).mock.calls[0][0] as { data: Record<string, unknown> };
    expect(person).toEqual({ jobId: 'job-1', isBot: false });
  });

  it('reports a failed write in the body without throwing', async () => {
    vi.mocked(prisma.job.updateMany).mockRejectedValue(new Error('timeout exceeded when trying to connect'));
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: false, reason: 'persist_failed' });
  });
});

describe('POST /api/jobs/[id]/track-view, not a person', () => {
  it.each([
    ['a known bot user agent, whatever its body says', { userAgent: GPTBOT }, 'user-agent'],
    ['no user agent', { userAgent: null }, 'user-agent'],
    ['no people signal (an automated browser, or a page script from before the release)', { userAgent: AUTOMATED_CHROME, body: null }, 'no-human-signal'],
    ['a body without human: true', { body: JSON.stringify({ via: 'scroll' }) }, 'no-human-signal'],
    ['an interaction the page never reports', { body: JSON.stringify({ human: true, via: 'load' }) }, 'no-human-signal'],
    ['a body that reports automation', { body: JSON.stringify({ human: true, via: 'scroll', webdriver: true }) }, 'webdriver'],
  ] as const)('records %s as a bot and counts nothing', async (_name, sent, reason) => {
    const res = await post(sent);

    expect(await res.json()).toEqual({ success: true, counted: false });
    expect(prisma.job.updateMany).not.toHaveBeenCalled();
    expect(prisma.jobViewEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ jobId: 'job-1', isBot: true, botReason: reason, country: 'US' }),
    });
  });

  it('checks the listing is live before recording a bot, by the same predicate', async () => {
    await post({ userAgent: GPTBOT });
    expect(prisma.job.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'job-1', isPublished: true }) }),
    );
  });

  it('records nothing for a bot on a job that is not a live listing', async () => {
    vi.mocked(prisma.job.findFirst).mockResolvedValue(null as never);
    const res = await post({ userAgent: GPTBOT });
    expect(await res.json()).toEqual({ success: false, reason: 'job_not_found' });
    expect(prisma.jobViewEvent.create).not.toHaveBeenCalled();
  });

  it('never writes the retired view_count', async () => {
    await post();
    await post({ userAgent: GPTBOT });
    const written = vi.mocked(prisma.job.updateMany).mock.calls.map(([args]) => Object.keys((args as { data: object }).data));
    expect(written).toEqual([['humanViewCount']]);
  });

  it('does not read a body that declares itself longer than any beacon, and counts nothing', async () => {
    const { POST } = await import('@/app/api/jobs/[id]/track-view/route');
    const oversized = new Request('https://example.com/api/jobs/job-1/track-view', {
      method: 'POST',
      headers: { 'user-agent': BROWSER, 'content-length': '5000000' },
      body: PERSON_BODY,
    });
    const read = vi.spyOn(oversized, 'text');

    const res = await POST(oversized as never, { params: params() } as never);

    expect(read).not.toHaveBeenCalled();
    expect(await res.json()).toEqual({ success: true, counted: false });
    expect(prisma.job.updateMany).not.toHaveBeenCalled();
    expect(prisma.jobViewEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ isBot: true, botReason: 'no-human-signal' }),
    });
  });
});
