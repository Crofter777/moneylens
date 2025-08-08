import type {NextConfig} from 'next';
const withPWA = require("@ducanh2912/next-pwa").default({
  dest: "public",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  swcMinify: true,
  disable: process.env.NODE_ENV === "development",
  workboxOptions: {
    disableDevLogs: true,
  },
  // Solution for potential build errors related to experimental features:
  // Disable experimental features known to cause issues with PWA build
  experimental: {
      appDir: true, // Keep using App Router
      // Disable features potentially causing issues if errors occur
      // serverComponentsExternalPackages: [], // Example if this causes issues
      // typedRoutes: false, // Example if this causes issues
  },
  // Ensure webpack configuration is compatible if custom config exists
  // webpack: (config, { isServer }) => {
  //   // Add any custom webpack config here, ensuring it doesn't conflict
  //   return config;
  // },
});


const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
   reactStrictMode: true, // Recommended for React development
};

export default withPWA(nextConfig);
// export default nextConfig; // Uncomment this line and comment above if PWA build fails
