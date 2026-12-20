/** `www.` is the same website to everybody but the browser. What is left has to be a name of its own. */
function withoutWww(host: string): string {
  return host.replace(/^www\.(?=[^.]+\.)/, '');
}

const isSameSite = (a: string, b: string) => withoutWww(a) === withoutWww(b);

/** Whether a website is on the list, with or without `www.`. */
export function isSkipped(host: string, sites: readonly string[]): boolean {
  return sites.some((site) => isSameSite(site, host));
}

/** The list with a website on it, once. */
export function skipSite(sites: readonly string[], host: string): string[] {
  return isSkipped(host, sites) ? [...sites] : [...sites, host];
}

/** The list without a website, however it was written. */
export function unskipSite(sites: readonly string[], host: string): string[] {
  return sites.filter((site) => !isSameSite(site, host));
}

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * The host in what the user typed: a host name or a whole address. Takes and refuses the same as the
 * Apple app (`ExceptionSite.swift`), as both write to one list.
 *
 * @returns The host as the browser reports it (`location.hostname`), or `null` without one
 */
export function readSite(input: string): string | null {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return null;
  }

  const { protocol, hostname } = url;
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  if (hostname === 'localhost') return hostname;
  // Asked of the input too: a bare number would become an IP address
  const isName = text.includes('.') && hostname.includes('.') && hostname.split('.').every((label) => LABEL.test(label));
  return isName ? hostname : null;
}
