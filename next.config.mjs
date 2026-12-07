/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['bwip-js', '@prisma/client', 'bcryptjs'],
  experimental: { serverActions: { bodySizeLimit: '10mb' } },
};
export default nextConfig;
