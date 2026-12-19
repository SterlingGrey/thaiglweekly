// Content style is editorial. Distribution, studio, and missing tags cannot assign it.
export function contentStyle(show, today = new Date().toISOString().slice(0,10)) {
  const review = show.heat_review;
  if ((!show.heat || show.heat === 'unset') && !review) return null;
  const invalid = why => { throw new Error(show.id + ' content style: ' + why); };
  if (!review || !['mainstream','bold'].includes(show.heat) || review.decision !== show.heat)
    invalid('set heat to unset until a matching review is recorded');
  const {checked, basis, evidence} = review;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checked) || !Number.isFinite(Date.parse(checked)) ||
      new Date(checked).toISOString().slice(0,10) !== checked || checked > today)
    invalid('check the review date');
  if (!basis?.trim() || !Array.isArray(evidence) || !evidence.length)
    invalid('describe what the released edition shows and cite the evidence');
  for (const {episode, url} of evidence) {
    if (episode !== 'film' && (!Number.isInteger(episode) || episode < 1 ||
        (show.total_episodes && episode > show.total_episodes))) invalid('invalid episode');
    if (episode === 'film' && show.total_episodes > 1) invalid('cite an episode for a series');
    if (typeof url !== 'string' || !URL.canParse(url) || new URL(url).protocol !== 'https:')
      invalid('provide a secure link for each source');
    const airing = show.episodes?.find(ep => ep.number === episode)?.airs_at;
    if (airing && airing.slice(0,10) > checked) invalid('episode scheduled after review');
  }
  return review;
}

export function heatTag(series) {
  if (!contentStyle(series)) return '';
  if (series.heat === "bold") {
    return `<span class="tag tag-heat">🔥 Bold</span>`;
  }
  if (series.heat === "mainstream") {
    return `<span class="tag tag-tame">❄ Mainstream</span>`;
  }
  return "";
}
