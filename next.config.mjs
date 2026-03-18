/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,

  turbopack: {},

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },
};

export default nextConfig;