import createMDX from '@next/mdx';

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ['remark-math'],
    // Note: rehype-katex omits throwOnError and always catches/retries internally.
    rehypePlugins: [['rehype-katex', { strict: true }]],
  },
});

export default withMDX(nextConfig);
