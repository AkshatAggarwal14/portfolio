import rss from '@astrojs/rss';
import { getPublishedPosts } from '../data/posts';
import { site } from '../data/site';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();
  return rss({
    title: `${site.name} · Blogs`,
    description: site.description,
    site: context.site ?? 'https://akshataggarwal.is-a.dev',
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/blogs/${post.id}/`,
      categories: [post.data.category, ...post.data.tags],
    })),
  });
}
