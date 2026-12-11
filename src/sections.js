import { GFM, parser } from '@lezer/markdown';

const commentStart = (context, line) => (
  context.depth === 1 && line.indent < 4 && line.text.startsWith('%%', line.pos)
);

const markdown = parser.configure([
  GFM,
  {
    defineNodes: [{ name: 'ObsidianComment', block: true }],
    parseBlock: [{
      name: 'ObsidianComment',
      before: 'HTMLBlock',
      endLeaf: commentStart,
      parse(context, line) {
        if (!commentStart(context, line)) return false;

        const from = context.lineStart + line.pos;
        let closed = line.text.includes('%%', line.pos + 2);
        while (context.nextLine() && !closed) {
          closed = line.text.includes('%%');
        }
        context.addElement(context.elt('ObsidianComment', from, context.prevLineEnd()));
        return true;
      },
    }],
  },
]);

export function readSections(text) {
  const source = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const frontmatter = /^---[ \t]*\n(?:[^\n]*\n)*?(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(source);
  const contentStart = frontmatter?.[0].length ?? 0;
  const body = source.slice(contentStart);
  const sections = [];
  const parents = [];

  for (let node = markdown.parse(body).topNode.firstChild; node; node = node.nextSibling) {
    const match = /^(ATX|Setext)Heading([1-6])$/.exec(node.name);
    if (!match) continue;

    const level = Number(match[2]);
    const firstMark = node.getChild('HeaderMark');
    const lastMark = node.lastChild?.name === 'HeaderMark' ? node.lastChild : null;
    const titleStart = match[1] === 'ATX' ? firstMark.to : node.from;
    const titleEnd = lastMark && lastMark.from >= titleStart ? lastMark.from : node.to;
    const title = body.slice(titleStart, titleEnd).trim().replace(/\s*\n\s*/g, ' ');
    const start = contentStart + body.lastIndexOf('\n', node.from - 1) + 1;
    const id = sections.length;
    const previous = sections.at(-1);
    if (previous) previous.end = start;

    while (parents.length && parents.at(-1).level >= level) {
      const parent = parents.pop();
      parent.branchEnd = id;
    }

    const section = { id, level, depth: parents.length, title, start, end: source.length, branchEnd: 0 };
    sections.push(section);
    parents.push(section);
  }

  for (const parent of parents) parent.branchEnd = sections.length;
  return { source, sections };
}

export function buildPacket({ source, sections }, selected, includeChildren) {
  const included = new Set();
  const chunks = [];
  let through = 0;
  let rangeStart;
  let rangeEnd;

  for (const section of sections) {
    if (selected.has(section.id)) {
      through = includeChildren ? Math.max(through, section.branchEnd) : section.id + 1;
    }
    if (section.id < through) {
      included.add(section.id);
      rangeStart ??= section.start;
      rangeEnd = section.end;
    } else if (rangeStart !== undefined) {
      chunks.push(source.slice(rangeStart, rangeEnd));
      rangeStart = undefined;
    }
  }
  if (rangeStart !== undefined) chunks.push(source.slice(rangeStart, rangeEnd));

  const text = chunks.map(chunk => chunk.replace(/(?:\n[ \t]*)+$/, '')).join('\n\n');
  return { text, included };
}
