/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@blocknote/server-util'],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
