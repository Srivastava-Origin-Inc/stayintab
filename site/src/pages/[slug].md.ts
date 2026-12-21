import type { APIRoute } from 'astro';
import { tools, type Tool } from '../data/tools';
import { toolMarkdown } from '../data/markdown';

export function getStaticPaths() {
  return tools.map((t) => ({ params: { slug: t.slug }, props: { tool: t } }));
}
export const GET: APIRoute = ({ props }) =>
  new Response(toolMarkdown((props as { tool: Tool }).tool), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
