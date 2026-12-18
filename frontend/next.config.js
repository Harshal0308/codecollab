/** @type {import('next').NextConfig} */
module.exports = {
  images: { unoptimized: true },
  skipTrailingSlashRedirect: true,
  async rewrites() {
    const rawBackendUrl = (
      process.env.BACKEND_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:4000"
    ).replace(/\/+$/, "");

    const backendUrl = rawBackendUrl.replace(
      /^http:\/\/localhost(?=[:/]|$)/i,
      "http://127.0.0.1"
    );

    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/socket.io",
        destination: `${backendUrl}/socket.io/`,
      },
      {
        source: "/socket.io/:path*",
        destination: `${backendUrl}/socket.io/:path*`,
      },
    ];
  },
};
