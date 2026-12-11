import { getLanguage, MarkdownView, Modal, Notice, Plugin, Platform } from 'obsidian';
import { messages } from './messages.js';
import { buildPacket, readSections } from './sections.js';

export default class SectionPacketPlugin extends Plugin {
  onload() {
    this.labels = messages[getLanguage().split('-')[0]] ?? messages.en;
    this.addCommand({
      id: 'collect-sections',
      name: this.labels.command,
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view?.file) return false;
        if (!checking) void this.openPacket(view);
        return true;
      },
    });
    this.register(() => {
      this.request = undefined;
      this.packet?.close();
    });
  }

  async openPacket(view) {
    const request = Symbol();
    this.request = request;
    const file = view.file;
    let text;
    try {
      text = view.getMode() === 'source'
        ? view.editor.getValue()
        : await this.app.vault.cachedRead(file);
    } catch {
      if (this.request === request) new Notice(this.labels.readFailed);
      return;
    }

    if (this.request !== request || view.file !== file) return;
    const note = readSections(text);
    if (!note.sections.length) {
      new Notice(this.labels.empty);
      return;
    }
    this.packet?.close();
    this.packet = new SectionPacketModal(this.app, file.basename, note, this.labels, () => {
      this.packet = undefined;
    });
    this.packet.open();
  }
}

class SectionPacketModal extends Modal {
  constructor(app, name, note, labels, onDismiss) {
    super(app);
    this.name = name;
    this.note = note;
    this.labels = labels;
    this.onDismiss = onDismiss;
    this.selected = new Set();
    this.rows = [];
  }

  onOpen() {
    const { labels, contentEl } = this;
    this.setTitle('Section Packet');
    this.modalEl.addClass('section-packet');
    contentEl.createDiv({ cls: 'section-packet-note', text: this.name });
    const layout = contentEl.createDiv({ cls: 'section-packet-layout' });

    const sectionColumn = layout.createDiv({ cls: 'section-packet-column' });
    sectionColumn.createDiv({ cls: 'section-packet-label', text: labels.sectionList });
    const search = sectionColumn.createEl('input', {
      cls: 'section-packet-search',
      attr: { type: 'search', placeholder: labels.filter, 'aria-label': labels.filter },
    });
    const list = sectionColumn.createDiv({
      cls: 'section-packet-list',
      attr: { role: 'group', 'aria-label': labels.sectionList },
    });

    for (const section of this.note.sections) {
      const title = section.title || labels.untitled;
      const row = list.createEl('label', {
        cls: `section-packet-row section-packet-depth-${section.depth}`,
      });
      const input = row.createEl('input', { attr: { type: 'checkbox' } });
      row.createSpan({ cls: 'section-packet-row-title', text: title });
      input.addEventListener('change', () => {
        if (input.checked) this.selected.add(section.id);
        else this.selected.delete(section.id);
        this.updatePreview();
      });
      this.rows.push({ row, input, title: title.toLocaleLowerCase() });
    }
    const noMatches = list.createDiv({ cls: 'section-packet-empty', text: labels.noMatches });
    noMatches.hidden = true;
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase();
      let hasMatches = false;
      for (const { row, title } of this.rows) {
        row.hidden = !title.includes(query);
        if (!row.hidden) hasMatches = true;
      }
      noMatches.hidden = hasMatches;
    });

    const options = sectionColumn.createDiv({ cls: 'section-packet-options' });
    const childrenLabel = options.createEl('label', { cls: 'section-packet-option' });
    this.children = childrenLabel.createEl('input', { attr: { type: 'checkbox' } });
    childrenLabel.createSpan({ text: labels.children });
    this.children.addEventListener('change', () => this.updatePreview());

    const previewColumn = layout.createDiv({ cls: 'section-packet-column section-packet-output' });
    const previewLabel = previewColumn.createEl('label', { cls: 'section-packet-label', text: labels.preview });
    this.preview = previewLabel.createEl('textarea', {
      cls: 'section-packet-preview',
      attr: { readonly: '', spellcheck: 'false' },
    });

    const footer = contentEl.createDiv({ cls: 'section-packet-footer' });
    this.selectionStatus = footer.createDiv({
      cls: 'section-packet-status',
      attr: { role: 'status' },
    });
    this.clear = footer.createEl('button', { text: labels.clear, attr: { type: 'button' } });
    this.clear.addEventListener('click', () => {
      this.selected.clear();
      this.updatePreview();
    });
    this.copy = footer.createEl('button', {
      cls: 'mod-cta',
      text: labels.copy,
      attr: { type: 'button' },
    });
    this.copy.addEventListener('click', () => void this.copyMarkdown());
    this.updatePreview();
    if (!Platform.isMobile) search.focus();
  }

  updatePreview() {
    const { text, included } = buildPacket(this.note, this.selected, this.children.checked);
    this.preview.value = text;
    for (const [id, { row, input }] of this.rows.entries()) {
      const selected = this.selected.has(id);
      input.checked = selected;
      input.indeterminate = included.has(id) && !selected;
      row.toggleClass('is-included', included.has(id));
    }
    this.selectionStatus.setText(this.labels.count.replace('{count}', String(included.size)));
    this.clear.disabled = !this.selected.size;
    this.copy.disabled = !text;
  }

  async copyMarkdown() {
    try {
      await this.preview.ownerDocument.defaultView.navigator.clipboard.writeText(this.preview.value);
      new Notice(this.labels.copied);
    } catch {
      this.preview.focus();
      this.preview.select();
      new Notice(this.labels.copyFailed);
    }
  }

  onClose() {
    this.contentEl.empty();
    this.rows = [];
    this.selected.clear();
    this.onDismiss();
  }
}
