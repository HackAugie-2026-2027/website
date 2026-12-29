import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server output for the Cloud Run container.
  output: "standalone",
  poweredByHeader: false,
  // Keep `next dev` from adding an AGENTS.md to the repo.
  agentRules: false,
  serverExternalPackages: ["@google-cloud/firestore"],
};

export default nextConfig;
