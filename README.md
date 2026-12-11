# Section Packet

Collect selected sections from the current Obsidian note into one Markdown excerpt. The preview shows the text before it goes on the clipboard.

![Section Packet showing multiple selected headings and the assembled Markdown preview](docs/screenshot.png)

## Use

1. Open a Markdown note and run **Section Packet: Collect sections from current note** in the command palette.
2. Check the headings you want. Use the search field to filter the list without clearing your selections.
3. Turn on **Include subheadings** to include the selected sections’ entire branches. The preview keeps the note’s order and includes each section once.
4. Review the preview and click **Copy Markdown**.

The excerpt keeps the original heading levels, formatting, and link syntax. It starts at the first selected heading and excludes the note’s frontmatter and text before its first heading. With subheadings off, each heading includes the content up to the next heading. Headings inside lists, blockquotes, fenced code, or standalone Obsidian comments stay in their parent section’s text.

## 日本語

長いノートから必要な見出しを複数選び、1つのMarkdownとしてコピーできます。コマンドパレットで **Section Packet: 現在のノートから見出しを集める** を実行してください。見出しを選ぶと、元のノートの順に並んだプレビューが表示されます。**子見出しも含める** をオンにすると、選択した見出しの配下も取り込まれます。

## Install locally

Place `main.js`, `manifest.json`, and `styles.css` in your vault’s `.obsidian/plugins/section-packet/` folder. Refresh the installed plugins list and enable **Section Packet**.

The interface follows Obsidian’s language in English, Japanese, Simplified Chinese, German, and Russian. Section Packet reads the open note and writes the confirmed text to the clipboard. It makes no network requests and writes no vault files.

## Build

```sh
npm ci
npm test
npm run build
```
