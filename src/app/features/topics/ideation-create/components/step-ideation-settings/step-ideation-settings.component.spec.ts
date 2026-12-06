import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { StepIdeationSettingsComponent } from './step-ideation-settings.component';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';

describe('StepIdeationSettingsComponent (business logic)', () => {
  let component: StepIdeationSettingsComponent;
  let fixture: ComponentFixture<StepIdeationSettingsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTranslateService()],
      imports: [ StepIdeationSettingsComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(StepIdeationSettingsComponent);
    component = fixture.componentInstance;
    // Provide a default value for the required model
    fixture.componentRef.setInput('ideation', { question: '', allowAnonymous: false, disableReplies: false });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default ideation values', () => {
    expect(component.ideation().question).toBe('');
    expect(component.ideation().allowAnonymous).toBe(false);
    expect(component.ideation().disableReplies).toBe(false);
  });

  it('onIdeationUpdate() should emit the current ideation state', () => {
    fixture.componentRef.setInput('ideation', { question: 'What do you think?', allowAnonymous: false, disableReplies: false });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onIdeationUpdate();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ question: 'What do you think?' }));
  });

  it('when allowAnonymous is toggled on, disableReplies should also become true', () => {
    fixture.componentRef.setInput('ideation', { allowAnonymous: false, disableReplies: false });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onToggleAnonymous();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ disableReplies: true }));
  });

  it('when allowAnonymous is toggled off, should not force disableReplies', () => {
    fixture.componentRef.setInput('ideation', { allowAnonymous: true, disableReplies: false });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onToggleAnonymous();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ disableReplies: false }));
  });

  it('when allowAnonymous is on but disableReplies already true, should not force-override', () => {
    fixture.componentRef.setInput('ideation', { allowAnonymous: false, disableReplies: true });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onToggleAnonymous();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ disableReplies: true }));
  });

  it('canEditQuestion should be true when topic has draft status or no status', () => {
    fixture.componentRef.setInput('topic', { status: 'draft' });
    expect(component.canEditQuestion()).toBe(true);

    fixture.componentRef.setInput('topic', null);
    expect(component.canEditQuestion()).toBe(true);
  });

  it('canEditQuestion should be false when topic has ideation status and input is disabled', () => {
    fixture.componentRef.setInput('topic', { status: 'ideation' });
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.canEditQuestion()).toBe(false);

    const inputEl = fixture.nativeElement.querySelector('#ideation-question') as HTMLInputElement;
    expect(inputEl.disabled).toBe(true);
  });

  it('onQuestionChange should not update ideation when canEditQuestion is false', () => {
    fixture.componentRef.setInput('topic', { status: 'ideation' });
    fixture.componentRef.setInput('ideation', { question: 'Original' });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');

    component.onQuestionChange('Changed');
    expect(component.ideation().question).toBe('Original');
    expect(spy).not.toHaveBeenCalled();
  });

  it('onQuestionChange should update ideation and emit when canEditQuestion is true', () => {
    fixture.componentRef.setInput('topic', { status: 'draft' });
    fixture.componentRef.setInput('ideation', { question: 'Original' });
    const spy = vi.spyOn(component.ideationUpdate, 'emit');

    component.onQuestionChange('Changed');
    expect(component.ideation().question).toBe('Changed');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ question: 'Changed' }));
  });

  it('demographicKeys should only include age, gender, and residence', () => {
    expect(component.demographicKeys).toEqual(['age', 'gender', 'residence']);
  });

  it('onToggleTemplate toggles enableTemplate on and off and clears template on disable', () => {
    if (typeof Range !== 'undefined') {
      Range.prototype.getBoundingClientRect = () => ({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
      Range.prototype.getClientRects = () => ({ length: 0, item: () => null } as unknown as DOMRectList);
    }

    expect(component.enableTemplate()).toBe(false);
    expect(fixture.nativeElement.querySelector('.template_area_wrap')).toBeNull();

    component.onToggleTemplate(true);
    fixture.detectChanges();
    expect(component.enableTemplate()).toBe(true);
    expect(fixture.nativeElement.querySelector('.template_area_wrap')).toBeTruthy();

    component.updateTemplate('My template');
    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onToggleTemplate(false);
    fixture.detectChanges();

    expect(component.enableTemplate()).toBe(false);
    expect(component.ideation().template).toBe('');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ template: '' }));
    expect(fixture.nativeElement.querySelector('.template_area_wrap')).toBeNull();
  });

  it('automatically sets enableTemplate when loaded ideation has template', () => {
    if (typeof Range !== 'undefined') {
      Range.prototype.getBoundingClientRect = () => ({ width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
      Range.prototype.getClientRects = () => ({ length: 0, item: () => null } as unknown as DOMRectList);
    }

    fixture.componentRef.setInput('ideation', { id: 'ideation-2', question: 'Q', template: 'Existing template' });
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.enableTemplate()).toBe(true);
  });

  it('toggleDemographic adds required: true when checked, omits unchecked keys, and returns null when empty', () => {
    fixture.componentRef.setInput('ideation', { allowAnonymous: true, demographicsConfig: null });

    component.toggleDemographic('age', { target: { checked: true } } as unknown as Event);
    expect(component.ideation().demographicsConfig).toEqual({ age: { required: true } });

    component.toggleDemographic('gender', { target: { checked: true } } as unknown as Event);
    expect(component.ideation().demographicsConfig).toEqual({ age: { required: true }, gender: { required: true } });

    component.toggleDemographic('age', { target: { checked: false } } as unknown as Event);
    expect(component.ideation().demographicsConfig).toEqual({ gender: { required: true } });

    component.toggleDemographic('gender', { target: { checked: false } } as unknown as Event);
    expect(component.ideation().demographicsConfig).toBeNull();
  });

  it('toggling allowAnonymous off clears demographicsConfig to null', () => {
    fixture.componentRef.setInput('ideation', {
      allowAnonymous: true,
      disableReplies: true,
      demographicsConfig: { age: { required: true } }
    });

    component.onToggleAnonymous();
    expect(component.ideation().allowAnonymous).toBe(false);
    expect(component.ideation().demographicsConfig).toBeNull();
  });

  it('disables anonymous_area and blocks toggling when topic status is not draft', () => {
    fixture.componentRef.setInput('topic', { status: 'ideation' });
    fixture.componentRef.setInput('ideation', {
      allowAnonymous: false,
      demographicsConfig: null
    });
    TestBed.flushEffects();
    fixture.detectChanges();

    const anonArea = fixture.nativeElement.querySelector('.anonymous_area') as HTMLElement;
    expect(anonArea.classList.contains('disabled')).toBe(true);

    const spy = vi.spyOn(component.ideationUpdate, 'emit');
    component.onToggleAnonymous();
    component.toggleDemographic('age', { target: { checked: true } } as unknown as Event);

    expect(component.ideation().allowAnonymous).toBe(false);
    expect(component.ideation().demographicsConfig).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('passes TOGGLE_OFF when disableReplies is true and TOGGLE_ON when false', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      TOGGLE_ON: 'ON',
      TOGGLE_OFF: 'OFF',
      VIEWS: {
        IDEATION_CREATE: {
          LBL_DISABLE_REPLIES: 'Replies are turned: {{value}}'
        }
      }
    });
    translate.use('en');

    fixture.componentRef.setInput('ideation', { disableReplies: true, allowAnonymous: false });
    fixture.detectChanges();
    const repliesSpan = fixture.nativeElement.querySelector('[translate="VIEWS.IDEATION_CREATE.LBL_DISABLE_REPLIES"]') as HTMLElement;
    expect(repliesSpan).toBeTruthy();
    expect(repliesSpan.textContent).toContain('OFF');

    fixture.componentRef.setInput('ideation', { disableReplies: false, allowAnonymous: false });
    fixture.detectChanges();
    expect(repliesSpan.textContent).toContain('ON');
  });
});
