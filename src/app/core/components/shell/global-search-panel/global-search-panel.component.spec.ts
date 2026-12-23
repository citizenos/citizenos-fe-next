import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { of } from 'rxjs';
import { provideTranslateService } from '@ngx-translate/core';
import { GlobalSearchService } from '../../../services/global-search.service';
import { SearchService } from '../../../services/search.service';
import { UserStore } from '../../../state/user.store';
import { UiStateService } from '../../../services/ui-state.service';
import { GlobalSearchPanelComponent } from './global-search-panel.component';

@Component({ template: '', standalone: true })
class EmptyComponent {}

describe('GlobalSearchPanelComponent', () => {
  let mockGlobalSearch: { showSearch: ReturnType<typeof signal<boolean>> };
  let mockSearchService: { search: ReturnType<typeof vi.fn> };
  let mockUserStore: { isAuthenticated: ReturnType<typeof signal<boolean>>; user: ReturnType<typeof signal<null>> };
  let mockUiState: { showHelp: { set: ReturnType<typeof vi.fn> } };

  beforeEach(() => {
    vi.useFakeTimers();
    mockGlobalSearch = { showSearch: signal(false) };
    mockSearchService = { search: vi.fn().mockReturnValue(of({ results: {} })) };
    mockUserStore = { isAuthenticated: signal(false), user: signal(null) };
    mockUiState = { showHelp: { set: vi.fn() } };

    TestBed.configureTestingModule({
      imports: [GlobalSearchPanelComponent],
      providers: [
        provideTranslateService(),
        provideRouter([{ path: '**', component: EmptyComponent }]),
        { provide: GlobalSearchService, useValue: mockGlobalSearch },
        { provide: SearchService, useValue: mockSearchService },
        { provide: UserStore, useValue: mockUserStore },
        { provide: UiStateService, useValue: mockUiState }
      ]
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const createFixture = (): ComponentFixture<GlobalSearchPanelComponent> => {
    const fixture = TestBed.createComponent(GlobalSearchPanelComponent);
    fixture.detectChanges();
    return fixture;
  };

  it('should create and expose globalSearch service', () => {
    const fixture = createFixture();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.componentInstance.globalSearch).toBe(mockGlobalSearch);
    expect(fixture.componentInstance.searchInput()).toBe('');
  });

  it('should not render donate_wrap (#367 visual parity)', () => {
    const fixture = createFixture();
    expect(fixture.nativeElement.querySelector('#donate_wrap')).toBeNull();
  });

  it('unwraps .results and sends array include params for unauthenticated and authenticated users (#367)', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    mockGlobalSearch.showSearch.set(true);
    mockSearchService.search.mockReturnValue(of({
      results: {
        public: {
          topics: { count: 1, rows: [{ id: 't1', title: 'Climate Topic' }] }
        }
      }
    }));

    component.onInput({ target: { value: 'climate' } } as unknown as Event);
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect(mockSearchService.search).toHaveBeenCalledWith('climate', {
      include: ['public.topic', 'public.group'],
      limit: 2
    });
    expect(component.showResults()).toBe(true);
    expect(component.noResults()).toBe(false);
    expect(component.resultCount('public', 'topics')).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Climate Topic');

    mockUserStore.isAuthenticated.set(true);
    mockSearchService.search.mockClear();
    component.onInput({ target: { value: 'climate change' } } as unknown as Event);
    vi.advanceTimersByTime(300);
    expect(mockSearchService.search).toHaveBeenCalledWith('climate change', {
      include: ['my.topic', 'my.group', 'public.topic', 'public.group'],
      limit: 2
    });
  });

  it('shows no results text when API returns empty results', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    mockGlobalSearch.showSearch.set(true);
    mockSearchService.search.mockReturnValue(of({ results: {} }));

    component.onInput({ target: { value: 'nonexistent' } } as unknown as Event);
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    expect(component.showResults()).toBe(true);
    expect(component.noResults()).toBe(true);
    expect(fixture.nativeElement.querySelector('.results_no_results_wrap')).not.toBeNull();
  });

  it('viewMore() unwraps .results and appends rows', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    component.searchInput.set('climate');
    component.searchResults.set({
      public: {
        topics: { count: 3, rows: [{ id: 't1', title: 'Topic 1' }] }
      }
    });
    mockSearchService.search.mockReturnValue(of({
      results: {
        public: {
          topics: { count: 3, rows: [{ id: 't2', title: 'Topic 2' }] }
        }
      }
    }));

    component.viewMore('public', 'topics');

    expect(mockSearchService.search).toHaveBeenCalledWith('climate', {
      include: ['public.topic'],
      limit: 5,
      offset: 1
    });
    expect(component.resultRows('public', 'topics').map(r => r.id)).toEqual(['t1', 't2']);
  });

  it('clearSearch() resets stream so re-entering the same query searches again', () => {
    const fixture = createFixture();
    const component = fixture.componentInstance;
    mockGlobalSearch.showSearch.set(true);

    component.onInput({ target: { value: 'energy' } } as unknown as Event);
    vi.advanceTimersByTime(300);
    expect(mockSearchService.search).toHaveBeenCalledTimes(1);

    component.clearSearch();
    vi.advanceTimersByTime(300);
    expect(component.searchInput()).toBe('');
    expect(component.showResults()).toBe(false);

    component.onInput({ target: { value: 'energy' } } as unknown as Event);
    vi.advanceTimersByTime(300);
    expect(mockSearchService.search).toHaveBeenCalledTimes(2);
  });

  it('closes search drawer on Escape key', () => {
    const fixture = createFixture();
    mockGlobalSearch.showSearch.set(true);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(mockGlobalSearch.showSearch()).toBe(false);
  });

  it('toggleHelp() should close search and open help panel', () => {
    const fixture = createFixture();
    mockGlobalSearch.showSearch.set(true);
    fixture.componentInstance.toggleHelp();
    expect(mockGlobalSearch.showSearch()).toBe(false);
    expect(mockUiState.showHelp.set).toHaveBeenCalledWith(true);
  });
});
