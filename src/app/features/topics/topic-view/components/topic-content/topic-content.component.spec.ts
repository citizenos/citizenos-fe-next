import { vi, describe, it, expect, beforeEach } from 'vitest';
globalThis.ResizeObserver = class {
  observe() { return; }
  unobserve() { return; }
  disconnect() { return; }
} as unknown as typeof ResizeObserver;
globalThis.HTMLElement.prototype.scrollIntoView = vi.fn();
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopicContentComponent } from './topic-content.component';
import { provideTranslateService } from '@ngx-translate/core';
import { Topic } from '../../../../../core/interfaces/topic';

describe('TopicContentComponent', () => {
  let component: TopicContentComponent;
  let fixture: ComponentFixture<TopicContentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideTranslateService()],
      imports: [
        TopicContentComponent
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TopicContentComponent);
    component = fixture.componentInstance;
    
    component.topic.set({
      id: '123', title: 'Topic Title', intro: 'Short intro',
      description: '<p>Long description here...</p>', imageUrl: 'http://example.com/img.jpg',
      updatedAt: '2023', permission: { level: 'admin' }, status: 'inProgress',
      visibility: 'public', hashtag: null, join: { token: '', level: '' }, categories: [],
      endsAt: null, createdAt: '', sourcePartnerId: null, sourcePartnerObjectId: null,
      creator: { id: '', name: '' }, lastActivity: null, country: null, language: null,
      members: { users: { count: 1 }, groups: { count: 0 } },
      voteId: null, discussionId: null, comments: null, padUrl: '', authors: []
    } as Topic);
    
    component.tabTablet.set('');
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display topic title', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const titleElement = compiled.querySelector('.main_heading');
    expect(titleElement?.textContent).toContain('Topic Title');
  });

  it('should hide intro and content if tabTablet is set', () => {
    component.tabTablet.set('discussion');
    fixture.detectChanges();
    
    const compiled = fixture.nativeElement as HTMLElement;
    const introElement = compiled.querySelector('.topic_intro');
    const contentElement = compiled.querySelector('.topic_content');
    
    expect(introElement).toBeFalsy();
    expect(contentElement).toBeFalsy();
  });

  it('should toggle readMore state when toggleReadMore is called', () => {
    expect(component.readMore()).toBeFalsy();
    component.toggleReadMore();
    expect(component.readMore()).toBeTruthy();
    component.toggleReadMore();
    expect(component.readMore()).toBeFalsy();
  });

  it('should apply read_more_open, animate inline maxHeight, and unlock on max-height transitionend', () => {
    vi.useFakeTimers();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      return setTimeout(() => cb(performance.now()), 0) as unknown as number;
    });
    const el = fixture.nativeElement.querySelector('#topic_text_wrap') as HTMLElement;
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 900 });
    Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 384 });
    el.getBoundingClientRect = () => ({ height: 384 } as DOMRect);

    try {
      component.toggleReadMore();
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(component.readMore()).toBe(true);
      expect(el.classList.contains('read_more_open')).toBe(true);
      expect(component.maxHeight()).toBe('900px');

      component.onTransitionEnd({ target: el, propertyName: 'max-height' } as unknown as TransitionEvent);
      fixture.detectChanges();
      expect(component.maxHeight()).toBeNull();
    } finally {
      rafSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('should ignore transitionend from wrong property or child element', () => {
    const el = fixture.nativeElement.querySelector('#topic_text_wrap') as HTMLElement;
    const child = el.querySelector('.topic_title') as HTMLElement;
    component.readMore.set(true);
    component.maxHeight.set('900px');

    component.onTransitionEnd({ target: el, propertyName: 'opacity' } as unknown as TransitionEvent);
    expect(component.maxHeight()).toBe('900px');

    component.onTransitionEnd({ target: child, propertyName: 'max-height' } as unknown as TransitionEvent);
    expect(component.maxHeight()).toBe('900px');
  });

  it('should collapse back to readMore false and clear inline maxHeight after animation frame', () => {
    vi.useFakeTimers();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      return setTimeout(() => cb(performance.now()), 0) as unknown as number;
    });
    const el = fixture.nativeElement.querySelector('#topic_text_wrap') as HTMLElement;
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 900 });
    el.getBoundingClientRect = () => ({ height: 900 } as DOMRect);

    try {
      component.readMore.set(true);
      component.maxHeight.set(null);
      fixture.detectChanges();

      component.toggleReadMore();
      expect(component.readMore()).toBe(false);
      expect(component.maxHeight()).toBe('900px');

      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(component.maxHeight()).toBeNull();
    } finally {
      rafSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('should toggle immediately without inline maxHeight when prefers-reduced-motion is enabled', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });

    try {
      component.toggleReadMore();
      expect(component.readMore()).toBe(true);
      expect(component.maxHeight()).toBeNull();

      component.toggleReadMore();
      expect(component.readMore()).toBe(false);
      expect(component.maxHeight()).toBeNull();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
