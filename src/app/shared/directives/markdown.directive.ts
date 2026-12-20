import {
  Directive,
  ElementRef,
  input,
  OnInit,
  OnChanges,
  OnDestroy,
  output,
  inject,
  SimpleChanges,
} from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { marked } from 'marked';
import type EasyMDE from 'easymde';
import { DialogService } from '../dialog/dialog.service';
import { MarkdownLinkDialogComponent } from './components/markdown-link-dialog/markdown-link-dialog.component';
import { loadExternalStylesheet } from '../../core/utils/script-loader';
import { sanitizeHtml } from '../../core/utils/sanitize-html';
import { isSafeHttpUrl } from '../../core/utils/url-validation';

type EasyMDEWithToolbar = EasyMDE & {
  toolbarElements?: {
    write?: HTMLElement;
    preview?: HTMLElement;
  };
};

type EasyMDEToolbarItem = EasyMDE.ToolbarIcon & { text?: string };
type EasyMDEOptionsWithTextToolbar = Omit<EasyMDE.Options, 'toolbar'> & {
  toolbar?: boolean | readonly ('|' | EasyMDEToolbarItem)[];
};

@Directive({
  selector: '[cosMarkdown]',
  standalone: true,
})
export class MarkdownDirective implements OnInit, OnChanges, OnDestroy {
  item = input<string>('');
  initialValue = input<string | undefined>(undefined);
  itemChange = output<string>();
  limit = input<number>(100);
  placeholder = input<string | undefined>();
  cosMarkdownTranslateCharacterStatusKey = input<string | undefined>(undefined);

  private el = inject(ElementRef);
  private translate = inject(TranslateService);
  private dialog = inject(DialogService);

  private easymde: EasyMDE | null = null;
  private easyMDEClass: typeof EasyMDE | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private readonly CHAR_COUNTER_ELEMENT_CLASS_NAME = 'charCounter';

  ngOnInit(): void {
    loadExternalStylesheet('/assets/styles/easymde.css');
    void this.initEditor();
  }

  private async initEditor(): Promise<void> {
    const { default: EasyMDEConstructor } = await import('easymde');
    if (this.destroyed) return;
    this.easyMDEClass = EasyMDEConstructor;

    const placeholder =
      this.placeholder() ??
      this.el.nativeElement.attributes.getNamedItem('placeholder')?.value;

    const config: EasyMDEOptionsWithTextToolbar = {
      spellChecker: false,
      previewRender: (plainText: string) => sanitizeHtml(marked.parse(plainText) as string),
      toolbar: [
        {
          name: 'write',
          className: 'no-disable tab-active tab-action',
          text: this.translate.instant('MDEDITOR_TOOLTIP_WRITE'),
          action: (editor: EasyMDE) => {
            const ed = editor as EasyMDEWithToolbar;
            if (ed.isPreviewActive()) {
              EasyMDEConstructor.togglePreview(ed);
              ed.toolbarElements?.write?.classList.add('tab-active');
              ed.toolbarElements?.preview?.classList.remove('active');
            }
          },
          title: this.translate.instant('MDEDITOR_TOOLTIP_WRITE'),
        },
        {
          name: 'preview',
          className: 'no-disable tab-action',
          text: this.translate.instant('MDEDITOR_TOOLTIP_PREVIEW'),
          action: (editor: EasyMDE) => {
            const ed = editor as EasyMDEWithToolbar;
            if (!ed.isPreviewActive()) {
              EasyMDEConstructor.togglePreview(ed);
              ed.toolbarElements?.write?.classList.remove('tab-active');
              ed.toolbarElements?.preview?.classList.add('active');
            }
          },
          title: this.translate.instant('MDEDITOR_TOOLTIP_PREVIEW'),
        },
        {
          name: 'hyperlink',
          action: this.toggleLink(),
          className: 'fa md-right fa-link',
          title: this.translate.instant('MDEDITOR_TOOLTIP_HYPERLINK'),
        },
        '|',
        {
          name: 'unordered-list',
          action: EasyMDEConstructor.toggleUnorderedList,
          className: 'fa md-right fa-list-ul',
          title: this.translate.instant('MDEDITOR_TOOLTIP_UNORDERED_LIST'),
        },
        {
          name: 'ordered-list',
          action: EasyMDEConstructor.toggleOrderedList,
          className: 'fa md-right fa-list-ol',
          title: this.translate.instant('MDEDITOR_TOOLTIP_ORDERED_LIST'),
        },
        '|',
        {
          name: 'strikethrough',
          action: this.toggleStrikethrough(),
          className: 'fa md-right fa-strikethrough',
          title: this.translate.instant('MDEDITOR_TOOLTIP_STRIKETHROUGH'),
        },
        {
          name: 'italic',
          action: this.toggleItalic(),
          className: 'md-right fa fa-italic',
          title: this.translate.instant('MDEDITOR_TOOLTIP_ITALIC'),
        },
        {
          name: 'bold',
          action: this.toggleBold(),
          className: 'md-right fa fa-bold',
          title: this.translate.instant('MDEDITOR_TOOLTIP_BOLD'),
        },
      ],
      blockStyles: { italic: '_' },

      status: [
        {
          className: this.CHAR_COUNTER_ELEMENT_CLASS_NAME,
          defaultValue: (el: HTMLElement) => this.updateCharacterCount(el),
          onUpdate: (el: HTMLElement) => this.updateCharacterCount(el),
        },
      ],
      minHeight: '100px',
      element: this.el.nativeElement,
      initialValue: this.item() || this.initialValue() || '',
    };

    if (placeholder) {
      config.placeholder = this.translate.instant(placeholder);
    }

    this.easymde = new EasyMDEConstructor(config as EasyMDE.Options);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.easymde.codemirror.on('beforeChange', (cm: any, change: any) => { // CodeMirror types are complex, keeping any for now but narrowed in logic
      const maxLength = cm.getOption('maxLength') || this.limit();
      if (maxLength && change?.update && change?.text.length) {
        let str = change.text.join('\n');
        let delta =
          str.length -
          (cm.indexFromPos(change.to) - cm.indexFromPos(change.from));
        if (delta <= 0) return true;
        delta = cm.getValue().length + delta - maxLength;
        if (delta > 0) {
          str = str.slice(0, str.length - delta);
          change.update(change.from, change.to, str.split('\n'));
        }
      }
      return true;
    });

    this.easymde.codemirror.on('change', () => {
      this.itemChange.emit(this.easymde?.value() || '');
    });

    const wrapper = this.easymde.codemirror.getWrapperElement();
    if (wrapper && typeof ResizeObserver !== 'undefined') {
      let wasHidden = wrapper.offsetHeight === 0 || wrapper.offsetWidth === 0;
      this.resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        const isVisible = !!rect && rect.height > 0 && rect.width > 0;
        if (isVisible && wasHidden) {
          this.easymde?.codemirror?.refresh();
        }
        wasHidden = !isVisible;
      });
      this.resizeObserver.observe(wrapper);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.easymde) return;
    if (changes['item']) {
      const nextVal = this.item();
      if (nextVal !== this.easymde.value()) {
        this.easymde.value(nextVal);
      }
    } else if (changes['initialValue'] && !this.item() && !this.easymde.value() && this.initialValue()) {
      this.easymde.value(this.initialValue()!);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.easymde) {
      this.easymde.toTextArea();
      this.easymde = null;
    }
  }

  private trimSelection() {
    const editor = this.easymde;
    if (!editor?.codemirror || editor.isPreviewActive()) return;
    const cm = editor.codemirror;
    const startPoint = cm.getCursor('start');
    const endPoint = cm.getCursor('end');
    const text = cm.getSelection().trim();
    cm.replaceSelection(text);
    endPoint.ch = startPoint.ch + text.length + 1;
    cm.setSelection(startPoint, endPoint);
    cm.focus();
  }

  private toggleStrikethrough() {
    return () => {
      this.trimSelection();
      if (this.easymde && this.easyMDEClass) this.easyMDEClass.toggleStrikethrough(this.easymde);
    };
  }

  private toggleItalic() {
    return () => {
      this.trimSelection();
      if (this.easymde && this.easyMDEClass) this.easyMDEClass.toggleItalic(this.easymde);
    };
  }

  private toggleBold() {
    return () => {
      this.trimSelection();
      if (this.easymde && this.easyMDEClass) this.easyMDEClass.toggleBold(this.easymde);
    };
  }

  private toggleLink() {
    return () => {
      if (!this.easymde) return;
      const selected = this.easymde.codemirror.getSelection();
      this.dialog.open(MarkdownLinkDialogComponent, { data: { selected } })
        .afterClosed()
        .subscribe({
          next: (rawData: unknown) => {
            const data = rawData as { link?: string; linktext?: string } | undefined;
            if (!data?.link) return;
            let linkUrl = data.link.trim();
            if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(linkUrl)) {
              linkUrl = `https://${linkUrl}`;
            }
            if (!isSafeHttpUrl(linkUrl)) return;
            const editor = this.easymde;
            if (!editor?.codemirror || editor.isPreviewActive()) return;
            const cm = editor.codemirror;
            const end = `](#url#)`.replace('#url#', linkUrl);
            const startPoint = cm.getCursor('start');
            const endPoint = cm.getCursor('end');
            const text = `[${data.linktext || cm.getSelection()}${end}`;
            cm.replaceSelection(text);
            endPoint.ch = startPoint.ch + text.length + 1;
            cm.setSelection(endPoint, endPoint);
            cm.focus();
          },
        });
    };
  }

  private getCharLength() {
    return this.item()?.length ?? 0;
  }

  private updateCharacterCount(el: HTMLElement) {
    if (this.cosMarkdownTranslateCharacterStatusKey() && this.limit()) {
      const currentLength = this.easymde ? this.easymde.value().length : this.getCharLength();
      el.textContent = this.translate.instant(this.cosMarkdownTranslateCharacterStatusKey()!, {
        numberOfCharacters: `${currentLength}/${this.limit()}`,
      });
    }
  }
}
