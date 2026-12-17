import type { APIRoute, GetStaticPaths } from "astro";
import { getPostSources } from "../../data/posts";

export const getStaticPaths = (async () => {
  const sources = await getPostSources();
  return sources.map(({ slug, content }) => ({
    params: { slug },
    props: { markdown: content },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ markdown: string }> = ({ props }) =>
  new Response(props.markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
