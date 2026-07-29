/** @type {import('next').NextConfig} */
// Nothing exotic is required here: the App Router and the route handlers in
// app/api/** deploy natively to Vercel with zero extra configuration.
// `reactStrictMode` is the only opinion we add.
const nextConfig = {
  reactStrictMode: true,
};

module.exports = nextConfig;
