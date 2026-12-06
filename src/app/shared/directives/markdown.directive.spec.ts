import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { MarkdownDirective } from './markdown.directive';
import { DialogService } from '../dialog/dialog.service';

@Component({
  standalone: true,
  imports: [MarkdownDirective],
  template: `
    <textarea
      cosMarkdown
      [item]="item()"
      [initialValue]="initialValue()"
      [placeholder]="placeholder()"
    ></textarea>
  `,
})
class TestHostComponent {
  item = signal('');
  initialValue = signal<string | undefined>('Template value');
  placeholder = signal('INITIAL_KEY');
}

describe('MarkdownDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let directive: MarkdownDirective;
  let fakeEditor: {
    value: ReturnType<typeof vi.fn<(val?: string) => string>>;
    toTextArea: ReturnType<typeof vi.fn>;
    codemirror: { on: ReturnType<typeof vi.fn>; getWrapperElement: ReturnType<typeof vi.fn> };
  };

  beforeEach(async () => {
    let storedValue = 'Template value';
    fakeEditor = {
      value: vi.fn<(val?: string) => string>((val?: string) => {
        if (val !== undefined) storedValue = val;
        return storedValue;
      }),
      toTextArea: vi.fn(),
      codemirror: {
        on: vi.fn(),
        getWrapperElement: vi.fn(() => null),
      },
    };

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        provideTranslateService(),
        { provide: DialogService, useValue: { open: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    const debugEl = fixture.debugElement.query(By.directive(MarkdownDirective));
    directive = debugEl.injector.get(MarkdownDirective);
    // Avoid async EasyMDE import race in jsdom; attach mock editor after initial ngOnInit/ngOnChanges
    vi.spyOn(directive as unknown as { initEditor: () => Promise<void> }, 'initEditor').mockResolvedValue();
    fixture.detectChanges();
    (directive as unknown as { easymde: typeof fakeEditor }).easymde = fakeEditor;
  });

  it('does not overwrite editor value when only placeholder changes', () => {
    fakeEditor.value.mockClear();

    fixture.componentInstance.placeholder.set('UPDATED_KEY');
    fixture.detectChanges();

    // Calling value(next) with an argument should not have occurred
    const writeCalls = fakeEditor.value.mock.calls.filter((args) => args.length > 0);
    expect(writeCalls).toHaveLength(0);
    expect(fakeEditor.value()).toBe('Template value');
  });

  it('updates editor value when item input changes', () => {
    fakeEditor.value.mockClear();

    fixture.componentInstance.item.set('New item content');
    fixture.detectChanges();

    expect(fakeEditor.value).toHaveBeenCalledWith('New item content');
    expect(fakeEditor.value()).toBe('New item content');
  });
});
