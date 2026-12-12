import { OsuAPIRequestBuilder } from '@rian8337/osu-base';
import { DroidCard } from '../../src/index.browser';
import './style.css';

const nativeFetch = globalThis.fetch.bind(globalThis);

/**
 * v4rx.me does not send CORS headers, so its API cannot be called directly
 * from the browser. Relay those requests through Jina AI's reader instead.
 */
async function fetchProxied(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input == 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith('https://v4rx.me/api/')) return nativeFetch(input, init);

  const response = await nativeFetch(`https://r.jina.ai/${url}`, {
    headers: { 'x-no-cache': 'true' },
  });
  if (!response.ok) return response;

  const text = await response.text();

  // The reader reports the target's HTTP error in the body while still
  // responding with 200, so restore the original status for the API client.
  const target_status = /Target URL returned error (\d{3})/.exec(text)?.[1];
  if (target_status) {
    return new Response(JSON.stringify({ data: null, status: 'error' }), {
      status: Number(target_status),
      headers: { 'content-type': 'application/json' },
    });
  }

  const marker = 'Markdown Content:';
  const marker_index = text.indexOf(marker);
  const body = (marker_index == -1 ? text : text.slice(marker_index + marker.length)).trim();
  const json_start = body.indexOf('{');
  const json = json_start == -1 ? body : body.slice(json_start).trim();

  if (/^FAILED\b/i.test(json)) {
    return new Response(JSON.stringify({ data: [], status: 'success' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  if (!json.startsWith('{')) {
    return new Response(JSON.stringify({ data: null, status: 'error' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response(json, {
    status: response.status,
    headers: { 'content-type': 'application/json' },
  });
}

globalThis.fetch = fetchProxied;

const form = document.querySelector<HTMLFormElement>('#card-form')!;
const userInput = document.querySelector<HTMLInputElement>('#user')!;
const serverInput = document.querySelector<HTMLSelectElement>('#server')!;
const apiKeyInput = document.querySelector<HTMLInputElement>('#api-key')!;
const includeBannerInput = document.querySelector<HTMLInputElement>('#include-banner')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const result = document.querySelector<HTMLElement>('#result')!;
const card = document.querySelector<HTMLImageElement>('#card')!;
const download = document.querySelector<HTMLAnchorElement>('#download')!;
const submit = form.querySelector<HTMLButtonElement>('button')!;

let cardUrl: string | undefined;

function setLoading(loading: boolean): void {
  submit.disabled = loading;
  userInput.disabled = loading;
  serverInput.disabled = loading;
  apiKeyInput.disabled = loading;
  includeBannerInput.disabled = loading;
  submit.textContent = loading ? 'generating...' : 'generate card';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const user = userInput.value.trim();
  if (!user) return;

  const apiKey = apiKeyInput.value.trim();

  setLoading(true);
  result.hidden = true;
  // status.textContent = 'generating card...';

  try {
    OsuAPIRequestBuilder.setAPIKey(apiKey);

    const target = /^\d+$/.test(user) ? Number(user) : user;
    const bytes = await DroidCard.create(target, {
      includeBanner: includeBannerInput.checked,
      server: serverInput.value === 'rx' ? 'rx' : 'main',
    });
    const blob = new Blob([bytes as BlobPart], { type: 'image/png' });

    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = URL.createObjectURL(blob);

    card.src = cardUrl;
    download.href = cardUrl;
    download.download = `${user}-profile-card.png`;
    result.hidden = false;
    status.textContent = '';
  } catch (error) {
    console.error(error);
    status.textContent = error instanceof Error ? error.message : 'failed to generate the card.';
  } finally {
    setLoading(false);
  }
});
