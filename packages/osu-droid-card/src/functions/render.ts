import type { Score, User } from '@floemia/osu-droid-base';
import { MapInfo } from '@rian8337/osu-base';
import { CanvasHelper } from '../helpers/CanvasHelper';
import { ColorHelper } from '../helpers/ColorHelper';
import { DroidHelper } from '../helpers/DroidHelper';

import {
  assetPath,
  beatmapCoverUrl,
  canUseOsuApi,
  createCanvas,
  encodeCanvas,
  loadImage,
  proxyImageUrl,
  registerFonts,
  resizeImage,
  type Image,
  type SKRSContext2D,
} from '../platform';
import type { DroidCardOptions } from '../structures/DroidCardOptions';
import { HinaiAPI } from './HinaiAPI';

const MOD_ICON_SIZE = 44;

const map_info_cache = new Map<string, Promise<MapInfo | null>>();
const map_cover_cache = new Map<number, Promise<Image>>();
const mod_icon_cache = new Map<string, Promise<Image>>();

/**
 * Shortens a piece of text with an ellipsis until it fits in `maxWidth`.
 */
function fitText(ctx: SKRSContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;

  let result = text;
  while (result.length > 0 && ctx.measureText(`${result}...`).width > maxWidth) {
    result = result.slice(0, -1);
  }

  return `${result.trimEnd()}...`;
}

/**
 * The beatmap information needed to render a score row.
 */
interface BeatmapSummary {
  /**
   * The title of the beatmap.
   */
  title: string;

  /**
   * The difficulty name of the beatmap.
   */
  version: string;

  /**
   * The ID of the beatmapset containing the beatmap.
   */
  set_id: number;
}

/**
 * Fetches a beatmap's information, falling back to the mirrored osu! API when
 * the osu! API is unavailable or no API key is set.
 */
async function fetchMapInfo(hash: string): Promise<MapInfo | null> {
  if (canUseOsuApi()) {
    try {
      const map = await MapInfo.getInformation(hash, false);
      if (map) return map;
    } catch {}
  }

  return HinaiAPI.getBeatmap(hash);
}

/**
 * Converts a `MapInfo` to the data needed to render a score row.
 */
function fromMapInfo(map: MapInfo): BeatmapSummary {
  return {
    title: map.title,
    version: map.version,
    set_id: map.beatmapSetId,
  };
}

/**
 * Gets the beatmap data embedded in a score, if it has any.
 *
 * Scores from the osudroid!rx API already carry their `BeatmapData`, so no
 * request is needed for them.
 */
function fromEmbeddedBeatmap(score: Score): BeatmapSummary | null {
  const data = (score as Score & { beatmap_data?: BeatmapSummary }).beatmap_data;
  if (!data) return null;

  return {
    title: data.title,
    version: data.version,
    set_id: data.set_id,
  };
}

/**
 * Resolves the beatmap of a score.
 *
 * The beatmap is taken from the score itself. If it is not available, it is
 * fetched from the osu! API (or the mirrored osu! API) using the score's hash
 * and cached for later renders.
 */
async function resolveBeatmap(score: Score): Promise<BeatmapSummary | null> {
  const embedded = fromEmbeddedBeatmap(score);
  if (embedded) return embedded;

  if (score.map_info) return fromMapInfo(score.map_info);

  let pending = map_info_cache.get(score.hash);
  if (!pending) {
    pending = fetchMapInfo(score.hash);
    map_info_cache.set(score.hash, pending);
  }

  const map = await pending;
  return map ? fromMapInfo(map) : null;
}

/**
 * Loads the cover of a beatmap, caching it by beatmap set ID.
 */
async function getBeatmapCover(map: BeatmapSummary | null) {
  const set_id = map?.set_id;
  if (!set_id) return null;
  let pending = map_cover_cache.get(set_id);
  if (!pending) {
    pending = loadImage(beatmapCoverUrl(set_id)).catch(() => loadImage(assetPath('./fallback/default-bg@2x.png')));
    map_cover_cache.set(set_id, pending);
  }

  return pending;
}

/**
 * Loads the banner of a user, if they have one.
 */
async function getUserBanner(user: User): Promise<Image | null> {
  const url = proxyImageUrl(
    DroidHelper.isRXUser(user)
      ? `https://v4rx.me/user/banner/${user.id}.png/`
      : `https://new.osudroid.moe/api2/frontend/banner/userid/${user.id}`,
  );

  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const content_type = response.headers.get('content-type') ?? '';
    if (!content_type.startsWith('image/')) return null;

    return await loadImage(await response.arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * Loads a mod's icon, caching it by acronym.
 */
async function getModIcon(mod: string) {
  let pending = mod_icon_cache.get(mod);
  if (!pending) {
    let icon_path = '';
    if (mod.startsWith('CS')) {
      const rate = mod.match(/\b(\d+(?:\.\d+)?)(?=x\b)/)![1]!;
      icon_path += './CS/' + rate.replace('.', '') + '.png';
    } else icon_path += `./${mod}.png`;
    icon_path = assetPath('./icons/mods', icon_path);

    pending = loadImage(icon_path).then((image) => resizeImage(image, MOD_ICON_SIZE, MOD_ICON_SIZE));
    mod_icon_cache.set(mod, pending);
  }

  return pending;
}

export async function render(user: User, options?: DroidCardOptions) {
  await registerFonts();

  // init canvas
  const canvas = createCanvas(2000, 1080);
  const ctx = canvas.getContext('2d');

  // get avatar
  const avatar = await loadImage(user.avatar_url);

  // get banner, if the user has one and the caller wants it included
  const banner = options?.includeBanner === false ? null : await getUserBanner(user);

  // get accent color and saturation index, preferring the banner over the avatar
  const { accent, saturation_index } = await ColorHelper.getAccentColorInfo(banner ?? avatar);

  // get bg
  const bg = await CanvasHelper.tintImage(
    assetPath('./background/background2.png'),
    ColorHelper.adjustSaturation(ColorHelper.adjustBrightness(accent, -95), 75 * saturation_index),
    0.5,
  );
  // clip everything to round rect aka final image rounded corner
  ctx.roundRect(0, 0, canvas.width, canvas.height, 60);
  ctx.clip();

  // get user country flag
  const flag = user.country
    ? await CanvasHelper.getFlagImage(user.country)
    : await loadImage(assetPath('./fallback/unknown_flag.png'));

  // draw background
  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

  // replace the top half of the background with the banner, fading it out
  if (banner) {
    const banner_height = canvas.height / 2;
    const banner_canvas = createCanvas(canvas.width, banner_height);
    const banner_ctx = banner_canvas.getContext('2d');
    banner_ctx.filter = 'blur(9px) brightness(50%)';
    banner_ctx.drawImage(banner, -40, -40, canvas.width + 80, banner_height + 80);
    banner_ctx.filter = 'none';

    const banner_fade = banner_ctx.createLinearGradient(0, banner_height / 2, 0, banner_height);
    banner_fade.addColorStop(0, 'rgba(0,0,0,1)');
    banner_fade.addColorStop(1, 'rgba(0,0,0,0)');
    banner_ctx.globalCompositeOperation = 'destination-in';
    banner_ctx.fillStyle = banner_fade;
    banner_ctx.fillRect(0, 0, canvas.width, banner_height);

    ctx.drawImage(banner_canvas, 0, 0);
  }

  // draw background of second section
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  const bg_x = 40;
  const bg_y = 411;
  const bg_width = 1920;
  const bg_height = 629;
  const bg_radius = 90;
  const blurred_bg = createCanvas(canvas.width, canvas.height);
  const blurred_bg_ctx = blurred_bg.getContext('2d');
  blurred_bg_ctx.filter = 'blur(24px)';
  blurred_bg_ctx.drawImage(canvas, 0, 0);
  blurred_bg_ctx.filter = 'none';

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bg_x, bg_y, bg_width, bg_height, bg_radius);
  ctx.clip();
  ctx.drawImage(blurred_bg, 0, 0);
  ctx.restore();

  // brighten the container when the background behind it is too dark
  const container_sample = createCanvas(1, 1);
  const container_sample_ctx = container_sample.getContext('2d');
  container_sample_ctx.drawImage(blurred_bg, bg_x, bg_y, bg_width, bg_height, 0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = container_sample_ctx.getImageData(0, 0, 1, 1).data;
  const container_brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const container_fill = container_brightness < 0.1 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.4)';

  // draw background of second section
  ctx.fillStyle = container_fill;
  CanvasHelper.roundFillRect(ctx, bg_x, bg_y, bg_width, bg_height, bg_radius);

  // draw gradient
  // const bg_gradient = ctx.createLinearGradient(0, 0, 0, 1080);
  // bg_gradient.addColorStop(0, "transparent");
  // bg_gradient.addColorStop(1, accent + "15");
  // ctx.fillStyle = bg_gradient;
  // CanvasHelper.roundFillRect(ctx, bg_x, bg_y, bg_width, bg_height, bg_radius);

  // draw avatar
  CanvasHelper.drawRoundedImage(ctx, avatar, 80, 50, 320, 320, 60);

  // shadow
  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(0,0,0,0.3)';

  // draw username
  ctx.textBaseline = 'top';
  ctx.fillStyle = accent;
  ctx.font = '100px Title';

  ctx.fillText(user.username, 470, 100);

  // draw server icon and name below the username
  const rx_user = DroidHelper.isRXUser(user);
  const server_name = rx_user ? 'osudroid!relax' : 'osu!droid';
  const server_icon = await loadImage(assetPath('./icons/server', rx_user ? 'osudroid!relax.webp' : 'osu!droid.webp'));
  ctx.drawImage(server_icon, 470, 239, 80, 80);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '64px Subtitle';
  ctx.fillText(server_name, 580, 250);

  // draw rectangle of ranks and pp
  const ranking_x = 80;
  const ranking_y = 451;
  const ranking_width = 870;
  const ranking_height = 175;
  const ranking_radius = 60;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  CanvasHelper.roundFillRect(ctx, ranking_x, ranking_y, ranking_width, ranking_height, ranking_radius);

  // draw gradient
  // const rank_gradient = ctx.createLinearGradient(0, 451, 0, 601);
  // rank_gradient.addColorStop(0, "transparent");
  // rank_gradient.addColorStop(1, accent + "09");
  // ctx.fillStyle = rank_gradient;
  // CanvasHelper.roundFillRect(
  //   ctx,
  //   ranking_x,
  //   ranking_y,
  //   ranking_width,
  //   ranking_height,
  //   ranking_radius,
  // );
  // get earth emoji
  const earth = await loadImage(assetPath('./icons/earth.png'));

  // rank display
  // (earth emoji) #(global rank) | (country icon) #(country rank)
  const rank_top = 514;
  const rank_size = 55;
  const rank_middle = rank_top + rank_size / 2;
  const rank_gap = 30;
  const rank_separator_gap = 40;
  const rank_separator_width = 4;
  const rank_max_width = 500;

  const global_rank = user.statistics.rank.global ?? 0;
  const global_text = `#${global_rank.toLocaleString('en-US')}`;
  const country_rank = user.statistics.rank.country;
  const country_text = country_rank ? `#${country_rank.toLocaleString('en-US')}` : '';

  // glow of the global rank, based on how high the user is ranked
  const glow =
    global_rank === 1
      ? '#f47972' // red
      : global_rank >= 2 && global_rank <= 10
        ? '#72b7fc' // blue
        : global_rank >= 11 && global_rank <= 50
          ? '#ffef9e' // yellow
          : '#dedede';

  // shrink the font until the whole row fits in the available width
  let rank_font = 55;

  const measureRankRow = () => {
    ctx.font = `${rank_font}px Subtitle`;
    return (
      rank_size +
      rank_gap +
      ctx.measureText(global_text).width +
      rank_separator_gap +
      rank_separator_width +
      rank_separator_gap +
      rank_size +
      rank_gap +
      ctx.measureText(country_text).width
    );
  };
  while (rank_font > 24 && measureRankRow() > rank_max_width) rank_font -= 2;

  ctx.textBaseline = 'middle';
  ctx.font = `${rank_font}px Title`;

  const rank_separator_metrics = ctx.measureText('|');
  const rank_separator_height =
    rank_separator_metrics.actualBoundingBoxAscent + rank_separator_metrics.actualBoundingBoxDescent;

  let rank_x = 130;
  // earth emoji + global rank
  ctx.drawImage(earth, rank_x, rank_top - 3, rank_size, rank_size);
  rank_x += rank_size + rank_gap;

  ctx.fillStyle = '#FFFFFF';

  // draw global rank with glow
  ctx.save();
  ctx.shadowColor = glow;
  ctx.fillStyle = glow;
  ctx.shadowBlur = 40;
  ctx.fillText(global_text, rank_x, rank_middle);
  ctx.restore();

  rank_x += ctx.measureText(global_text).width + rank_separator_gap;

  if (user.country) {
    // separator
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    CanvasHelper.roundFillRect(
      ctx,
      rank_x,
      rank_middle - rank_separator_height / 2,
      rank_separator_width,
      rank_separator_height,
      rank_separator_width / 2,
    );
    rank_x += rank_separator_width + rank_separator_gap;

    // flag icon + country rank
    ctx.drawImage(flag, rank_x, rank_top - 5, rank_size + 5, rank_size + 5);
    rank_x += rank_size + rank_gap;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(country_text, rank_x, rank_middle);
    ctx.restore();
  }

  // draw pp
  const pp = user.statistics.pp.toLocaleString('en-US', { maximumFractionDigits: 0 }) + 'pp';
  ctx.textAlign = 'right';
  ctx.fillText(pp, 880, rank_middle);

  // draw rating square
  const rating = DroidHelper.getOverallRating(user);
  const rating_x = 650;
  const rating_y = 638;
  const rating_width = 300;
  const rating_height = 362;
  const rating_radius = 60;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  CanvasHelper.roundFillRect(ctx, rating_x, rating_y, rating_width, rating_height, rating_radius);

  // draw gradient
  // const rating_gradient = ctx.createLinearGradient(
  //   0,
  //   rating_y,
  //   0,
  //   rating_y + rating_height,
  // );
  // rating_gradient.addColorStop(0, "transparent");
  // rating_gradient.addColorStop(1, accent + "12");
  // ctx.fillStyle = rating_gradient;
  // CanvasHelper.roundFillRect(
  //   ctx,
  //   rating_x,
  //   rating_y,
  //   rating_width,
  //   rating_height,
  //   rating_radius,
  // );

  const rating_icon_size = 240;
  const rating_icon = resizeImage(
    await loadImage(assetPath(`./icons/ranks/${rating}.png`)),
    rating_icon_size,
    rating_icon_size,
  );
  const rating_glow = await ColorHelper.getDominantColor(rating_icon);
  const rating_icon_x = rating_x + (rating_width - rating_icon_size) / 2;
  const rating_icon_y = rating_y + (rating_height - rating_icon_size) / 2 + 10;

  ctx.save();
  ctx.shadowColor = rating_glow;
  ctx.shadowBlur = 40;
  ctx.drawImage(rating_icon, rating_icon_x, rating_icon_y, rating_icon_size, rating_icon_size);
  ctx.restore();

  // draw rating label
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '34px Title';
  ctx.fillText('RATING', rating_x + rating_width / 2, rating_y + 56);
  ctx.restore();

  // draw stats of the user, to the left of the rating square
  const stats_x = 120;
  const stats_right = 530;

  // separator between the stats and the rating square
  const separator_x = (stats_right + rating_x) / 2;
  const separator_margin = 40;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  CanvasHelper.roundFillRect(ctx, separator_x, rating_y + separator_margin, 4, rating_height - separator_margin * 2, 1);

  const stats_rows = [
    {
      label: 'ACCURACY',
      value: `${((user.statistics.accuracy ?? 0) * 100).toFixed(2)}%`,
    },
    {
      label: 'PLAYCOUNT',
      value: (user.statistics.playcount ?? 0).toLocaleString('en-US'),
    },
    {
      label: 'TOTAL SCORE',
      value: new Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(user.statistics.total_score),
    },
  ];

  ctx.save();
  ctx.textBaseline = 'middle';

  ctx.font = '30px Title';
  stats_rows.forEach((row, index) => {
    const row_middle = rating_y + 56 + index * 60;

    // label
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.fillText(row.label, stats_x, row_middle);

    // value
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(row.value, stats_right, row_middle);
  });

  // draw level
  const profile_level = DroidHelper.calculateProfileLevel(user);
  const level = Math.floor(profile_level);
  const level_progress = Math.min(Math.max(profile_level - level, 0), 1);

  const level_x = 120;
  const level_y = rating_y + 56 + 190;
  const level_width = stats_right - 120;
  const level_height = 110;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  CanvasHelper.roundFillRect(ctx, level_x, level_y, level_width, level_height, 30);

  // draw level progress bar
  const bar_x = stats_x + 45;
  const bar_y = rating_y + rating_height - 50;
  const bar_height = 15;
  const bar_radius = bar_height / 2;
  const bar_width = 320;

  ctx.fillStyle = accent;
  ctx.font = ctx.textAlign = 'left';
  ctx.fillText(`LEVEL ${level}`, bar_x, bar_y - 25);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText((level_progress * 100).toFixed(0) + '%', bar_x + bar_width, bar_y - 25);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';

  CanvasHelper.roundFillRect(ctx, bar_x, bar_y, bar_width, bar_height, bar_radius);

  if (level_progress > 0) {
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.fillStyle = accent;
    CanvasHelper.roundFillRect(
      ctx,
      bar_x,
      bar_y,
      Math.max(bar_height, bar_width * level_progress),
      bar_height,
      bar_radius,
    );
    ctx.restore();
  }
  ctx.restore();

  const scores = DroidHelper.getBestScores(user).slice(0, 3);

  // Resolve beatmaps and covers up front so their network requests run in
  // parallel instead of one at a time while drawing.
  const score_maps = await Promise.all(scores.map((score) => resolveBeatmap(score)));
  await Promise.all(score_maps.map((map) => getBeatmapCover(map)));

  const score_x = 1000;
  const score_y = ranking_y;
  const step = 187;
  const score_width = ranking_width + 51;
  const score_height = ranking_height;
  const radii = [
    [60, 60, 30, 30],
    [30, 30, 30, 30],
    [30, 30, 60, 60],
  ];

  const cover_radii = [
    [30, 60, 30, 30],
    [30, 30, 30, 30],
    [30, 30, 60, 30],
  ];
  // the score's position is displayed to the left of its card
  const index_width = 90;
  const card_x = score_x + index_width;
  const card_width = score_width - index_width;
  const card_padding = 35;
  const score_rank_styles = [
    { fill: '#ffd166', glow: '#ffb703' },
    { fill: '#e5e7eb', glow: '#9ca3af' },
    { fill: '#d08b5b', glow: '#a1552c' },
  ];

  for (const [index, score] of scores.entries()) {
    const row_y = score_y + step * index;
    const row_middle = row_y + score_height / 2;
    const row_radius = radii[index]!;
    const rank_style = score_rank_styles[index]!;

    // background of the whole row, including the index
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    CanvasHelper.roundFillRect(ctx, score_x, row_y, score_width, score_height, row_radius);

    // card background, holding the beatmap cover
    const card_radius = cover_radii[index]!;
    const map_summary = score_maps[index] ?? null;
    const cover = await getBeatmapCover(map_summary);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(card_x, row_y, card_width, score_height, card_radius);
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fill();
    ctx.clip();

    if (cover) {
      // draw the cover blurred and slightly oversized to avoid transparent edges
      ctx.filter = 'blur(10px) brightness(40%) saturate(40%)';
      ctx.globalAlpha = 0.9;
      ctx.drawImage(cover, card_x - 40, row_y - 40, card_width + 80, score_height + 80);
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
    }

    // darken the left for the title and the right for the pp and accuracy
    // const cover_gradient = ctx.createLinearGradient(
    //   card_x,
    //   0,
    //   card_x + card_width,
    //   0,
    // );
    // cover_gradient.addColorStop(0, "rgba(0,0,0,0.35)");
    // cover_gradient.addColorStop(0.55, "rgba(0,0,0,0.55)");
    // cover_gradient.addColorStop(1, "rgba(0,0,0,0.72)");
    // ctx.fillStyle = cover_gradient;
    // ctx.fillRect(card_x, row_y, card_width, score_height);
    ctx.restore();

    // score index
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '55px Title';
    ctx.shadowColor = rank_style.glow;
    ctx.shadowBlur = 35;
    ctx.fillStyle = rank_style.fill;
    ctx.fillText(`${index + 1}`, score_x + index_width / 2, row_middle);
    ctx.restore();

    // score rank image
    const rank_image_path = assetPath('./icons/ranks', `${score.rank}.png`);
    const score_rank_icon = await loadImage(rank_image_path);

    // pp and accuracy, right aligned
    const pp_text = `${Math.round(score.pp ?? 0).toLocaleString('en-US')}pp`;

    const accuracy = score.accuracy.value * 100;
    const accuracy_text = `${accuracy.toFixed(2)}%`;

    // draw the rank image
    ctx.save();
    ctx.font = '42px Title';
    const pp_width = ctx.measureText(pp_text).width;
    ctx.font = '26px Subtitle';
    const accuracy_width = ctx.measureText(accuracy_text).width;
    const result_width = Math.max(pp_width, accuracy_width);
    const rank_icon_size = 72;
    const rank_icon_x = card_x + card_width - card_padding - result_width - 24 - rank_icon_size;
    const title_max_width = rank_icon_x - (card_x + card_padding) - 20;
    ctx.restore();

    if (score_rank_icon) {
      const rank_icon = resizeImage(score_rank_icon, rank_icon_size, rank_icon_size);
      ctx.drawImage(rank_icon, rank_icon_x, row_middle - rank_icon_size / 2, rank_icon_size, rank_icon_size);
    }

    // beatmap title and difficulty
    const title = map_summary?.title ?? '';
    const version = map_summary?.version ?? '';
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    ctx.font = '36px Title';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(fitText(ctx, title, title_max_width), card_x + card_padding, row_y + 24);

    ctx.font = '28px Subtitle';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(fitText(ctx, version, title_max_width), card_x + card_padding, row_y + 72);

    // mod icons, below the difficulty
    const mod_icon_size = MOD_ICON_SIZE;
    const mod_gap = 8;
    const mod_y = row_y + 111;
    let mod_x = card_x + card_padding;

    // i mean rv6 is nottttt a *mod* per se.............. right??
    let ordered_mods = score.mods
      .toString()
      .split(',')
      .filter((m) => m != 'RV6');
    if (ordered_mods.length == 0 || ordered_mods[0] == '') ordered_mods = ['NM'];
    for (const mod of ordered_mods) {
      if (mod_x + mod_icon_size > card_x + card_padding + title_max_width) {
        break;
      }
      const mod_icon = await getModIcon(mod);
      if (!mod_icon) continue;

      ctx.drawImage(mod_icon, mod_x, mod_y, mod_icon_size, mod_icon_size);
      mod_x += mod_icon_size + mod_gap;
    }

    // pp and accuracy, right aligned
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    ctx.font = '42px Title';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pp_text, card_x + card_width - card_padding, row_y + 70);

    ctx.font = '26px Subtitle';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(accuracy_text, card_x + card_width - card_padding, row_y + 120);
    ctx.restore();
  }

  return encodeCanvas(canvas);
}

// export async function renderCustomSpeedMod() {
//   const multis = [
//     0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5, 1.55,
//     1.6, 1.65, 1.7, 1.75, 1.8, 1.85, 1.9, 1.95, 2,
//   ];

//   const incr = await loadImage(path.join(assets, './icons/mods/mod_inc_square.png'));
//   const decr = await loadImage(path.join(assets, './icons/mods/mod_deq_square.png'));
//   const spdmtr = await loadImage(path.join(assets, './icons/mods/speedom.png'));

//   for (const multi of multis) {
//     const canvas = createCanvas(512, 512);
//     const ctx = canvas.getContext('2d');
//     const increase = multi > 1;
//     if (!increase) ctx.drawImage(decr, 0, 0);
//     else ctx.drawImage(incr, 0, 0);
//     const mult = multi.toLocaleString('en-US', { minimumFractionDigits: 2 });
//     ctx.font = '150px Title';
//     ctx.textAlign = 'center';
//     ctx.textBaseline = 'middle';
//     ctx.fillStyle = increase ? '#4d2f2f' : '#3a4d34';
//     ctx.drawImage(await CanvasHelper.tintImage(spdmtr, ctx.fillStyle, 1), 73, 48);

//     ctx.fillText(`${mult}x`, 512 / 2, 368);
//     const buffer = await canvas.encode('png');
//     writeFileSync(path.join(assets, `./icons/mods/CS/${mult.replace('.', '')}.png`), buffer);
//   }
// }
