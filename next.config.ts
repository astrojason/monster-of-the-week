import type { NextConfig } from "next";
import { readGitLog } from "./src/lib/changelog";

const nextConfig: NextConfig = {
  // Captured at build time: the deployed server has no git repository to read.
  env: { CHANGELOG: JSON.stringify(readGitLog()) },
};

export default nextConfig;
