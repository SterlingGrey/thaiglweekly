// Both layouts use the same reviewed catalog record and standard episode clock.
export function trackerExtrasData(catalog) {
  const entries = catalog.series.flatMap(series => {
    const access = series.early_access;
    const standard = series.episodes?.find(ep => ep.number === access?.episode);
    return access && standard ? [{id: series.id, ...access, standardAt: standard.airs_at}] : [];
  });
  return '<script>window.tgwEarlyAccess=' + JSON.stringify(entries).replace(/</g, '\\u003c') + ';</script>';
}

// An edition belongs to one viewing link, never to every service on a show.
export function weeklyLinkInfo(series, platform) {
  const url = URL.canParse(platform.url) ? new URL(platform.url) : null;
  const isHome = !url || /^\/(?:[a-z]{2}(?:[_-][a-z]{2})?|home)?\/?$/i.test(url.pathname);
  const youtube = url && /(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname);
  const video = youtube && (url.hostname === 'youtu.be' ? url.pathname.slice(1) :
    url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]);
  const promo = video && video === series.trailer_youtube_id ? series.trailer_kind || 'trailer' :
    video && video === series.pilot_youtube_id ? 'pilot' : null;
  const detail = promo || platform.link_label || '';
  const uncut = series.confidence === 'confirmed' && platform.uncut === true &&
    !isHome && url.protocol === 'https:' && !/trailer|pilot|teaser|preview|homepage/i.test(detail) &&
    (!youtube || !!video || (url.pathname === '/playlist' && url.searchParams.has('list')));
  return {isHome, detail, uncut};
}
