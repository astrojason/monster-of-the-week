import { execFileSync } from "child_process";

export interface ChangelogEntry {
  hash: string;
  message: string;
  date: string;
}

/**
 * Reads git history without a shell, so the format's separators aren't treated as pipes. The pathspec
 * keeps the other app's commits out while keeping this app's history from before it moved to apps/web.
 */
export function readGitLog(): ChangelogEntry[] {
  return execFileSync("git", ["log", "--pretty=format:%h%x00%s%x00%ad", "--date=short", "-n", "50", "--", ":(top)", ":(top,exclude)apps/motw_rag"])
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, message, date] = line.split("\0");
      return { hash, message, date };
    });
}
