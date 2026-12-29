import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server output for the Cloud Run container.
  output: "standalone",
  poweredByHeader: false,
  // These two keep Next.js from adding an AGENTS.md to the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  serverExternalPackages: ["@google-cloud/firestore"],
};

export default nextConfig;
