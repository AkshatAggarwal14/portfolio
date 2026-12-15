import { getCollection } from 'astro:content';

export async function getPublishedPosts() {
  const posts = await getCollection('posts', ({ data }) => !data.sample);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
