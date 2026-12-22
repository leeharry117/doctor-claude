import * as cheerio from 'cheerio';

/**
 * Fetch and parse a page, throwing if the site failed or blocked the request
 */
export async function loadPage(url: string, siteName: string): Promise<cheerio.CheerioAPI> {
  let response: Response;
  let html: string;

  try {
    response = await fetch(url);
    html = await response.text();
  } catch (error) {
    // fetch only says "fetch failed"; the reason is in its cause
    const cause = (error as Error).cause as NodeJS.ErrnoException | undefined;
    const reason = cause?.message || cause?.code || (error as Error).message;
    throw new Error(`Could not reach ${siteName}: ${reason}`, { cause: error });
  }

  if (!response.ok) {
    throw new Error(`${siteName} returned HTTP ${response.status} ${response.statusText}`.trim());
  }

  // NCBI sends this page to automated clients with HTTP 200, so the status does not reveal it
  if (html.includes('google.com/recaptcha/challengepage')) {
    throw new Error(`${siteName} blocked automated access with a reCAPTCHA browser check`);
  }

  return cheerio.load(html);
}
