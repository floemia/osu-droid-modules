import { OsuAPIRequestBuilder } from '@rian8337/osu-base';
import { DroidCard } from '../../src/index.browser';
import './style.css';

const form = document.querySelector<HTMLFormElement>('#card-form')!;
const userInput = document.querySelector<HTMLInputElement>('#user')!;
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
    const bytes = await DroidCard.create(target, undefined, { includeBanner: includeBannerInput.checked });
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
