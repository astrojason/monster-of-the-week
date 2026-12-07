import type { HunterLink } from "./types";

/** Validates edited links for saving: blank rows are dropped, bare addresses get https. */
export function cleanLinks(links: HunterLink[]): HunterLink[] {
  return links
    .map((l) => ({ name: l.name.trim(), url: l.url.trim() }))
    .filter((l) => l.name || l.url)
    .map(({ name, url }) => {
      if (!name || !url) throw new Error(`Each link needs both a name and a target (got "${name || url}").`);
      const full = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
      if (!/^https?:\/\/[^\s]+$/i.test(full)) throw new Error(`"${url}" is not a web address (http or https).`);
      return { name, url: full };
    });
}
