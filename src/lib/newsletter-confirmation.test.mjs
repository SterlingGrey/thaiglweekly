import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextIssueDate, publishedIssue } from '../../js/newsletter-confirmation.js';

test('Monday rollover is 6:30 Eastern, including daylight time and New Year', () => {
  for (const [instant, expected] of [
    ['2026-12-13T23:59Z','2026-12-14'], ['2026-12-14T11:29:59Z','2026-12-14'],
    ['2026-12-14T11:30Z','2026-12-21'], ['2026-12-30T01:45Z','2027-01-04'],
    ['2026-03-09T10:29:59Z','2026-03-09'], ['2026-03-09T10:30Z','2026-03-16'],
    ['2026-11-02T11:29Z','2026-11-02'], ['2026-11-02T11:30Z','2026-11-09'],
  ]) assert.equal(nextIssueDate(new Date(instant)).toISOString().slice(0,10), expected);
});
test('only use a public issue path inside the newest-first archive', () => {
  const list = '<ul class="newsletter-archive-list" aria-label="Past issues">';
  assert.equal(publishedIssue('<a href="/newsletter/issue-099/">'+list+'<a href="/newsletter/issue-014/"><a href="/newsletter/issue-013/"></ul>'), '/newsletter/issue-014/');
  assert.equal(publishedIssue(list+'<a href="https://example.org/">'), undefined);
  assert.equal(publishedIssue(''), undefined);
});
