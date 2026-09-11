import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // 308 from the old /cashier/reports URL to the renamed /cashier/dashboard
  // route. Permanent so browsers cache it; preserves method + body for the
  // rare POST case. Lives in next.config rather than a per-page handler so
  // the redirect resolves BEFORE the (protected) layout / middleware gates
  // run, keeping any pre-login bookmark flow clean.
  async redirects() {
    return [
      {
        source: '/cashier/reports',
        destination: '/cashier/dashboard',
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 'example.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
};

export default nextConfig;
