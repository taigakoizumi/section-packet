import assert from 'node:assert/strict';
import test from 'node:test';
import { messages } from '../src/messages.js';
import { buildPacket, readSections } from '../src/sections.js';

const raw = [
  '---',
  'title: Trial',
  'key: |',
  '  ## YAML',
  '---',
  'Intro',
  '',
  '## Planning',
  '- [ ] First',
  '',
  '### Dates',
  'Monday',
  '#### Review',
  'Friday',
  '',
  'Notes',
  '-----',
  'Skip this section.',
  '',
  '## Decisions ##',
  'External [[reference|a reference]].',
  '',
].join('\n');

test('reads ATX and Setext headings, excluding frontmatter', () => {
  const { sections } = readSections('\uFEFF' + raw.replaceAll('\n', '\r\n'));
  assert.deepEqual(sections.map(({ title, level, depth }) => [title, level, depth]), [
    ['Planning', 2, 0],
    ['Dates', 3, 1],
    ['Review', 4, 2],
    ['Notes', 2, 0],
    ['Decisions', 2, 0],
  ]);
});

test('ignores heading syntax inside non-heading blocks', () => {
  const note = [
    '# Real',
    '',
    '```markdown',
    '## Code',
    '%%',
    '```',
    '> ## Quote',
    '- ## List',
    '%%',
    '## Hidden',
    '%%',
    '<!--',
    '## HTML comment',
    '-->',
    '## Also real',
  ].join('\n');
  assert.deepEqual(readSections(note).sections.map(section => section.title), ['Real', 'Also real']);
});

test('returns an empty outline for a note without headings', () => {
  assert.deepEqual(readSections('A paragraph.\n').sections, []);
});

test('copies only selected sections and keeps the original order and syntax', () => {
  const note = readSections(raw);
  assert.equal(
    buildPacket(note, new Set([4, 0]), false).text,
    '## Planning\n- [ ] First\n\n## Decisions ##\nExternal [[reference|a reference]].',
  );
});

test('includes each descendant once, while keeping gaps out of the copy', () => {
  const note = readSections(raw);
  const packet = buildPacket(note, new Set([0, 1, 4]), true);
  assert.equal(
    packet.text,
    '## Planning\n- [ ] First\n\n### Dates\nMonday\n#### Review\nFriday\n\n## Decisions ##\nExternal [[reference|a reference]].',
  );
  assert.deepEqual([...packet.included], [0, 1, 2, 4]);
});

test('preserves heading indentation, hard breaks and repeated titles', () => {
  const note = readSections('  # Same\nOne  \n\n# Same\nTwo\n\n#\nUntitled');
  assert.deepEqual(note.sections.map(section => section.title), ['Same', 'Same', '']);
  assert.equal(buildPacket(note, new Set([0, 1, 2]), false).text,
    '  # Same\nOne  \n\n# Same\nTwo\n\n#\nUntitled');
});

test('includes all interface strings in supported languages', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['de', 'en', 'ja', 'ru', 'zh']);
  const keys = Object.keys(messages.en).sort();
  for (const labels of Object.values(messages)) {
    assert.deepEqual(Object.keys(labels).sort(), keys);
    assert.match(labels.count, /\{count\}/);
  }
});
