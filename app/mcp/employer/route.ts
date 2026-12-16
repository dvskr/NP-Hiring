import { handleMcpRequest } from '@/lib/mcp/server/http-handler';
import { EMPLOYER_ENDPOINT } from '@/lib/mcp/endpoints/employer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const handle = (request: Request): Promise<Response> => handleMcpRequest(request, EMPLOYER_ENDPOINT);

export { handle as GET, handle as POST, handle as DELETE, handle as OPTIONS };
