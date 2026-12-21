import { vi, describe, it, expect, beforeEach } from 'vitest';
import { TestBed, ComponentFixture, DeferBlockBehavior } from '@angular/core/testing';
import { signal, Component, NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, provideRouter, RouterOutlet } from '@angular/router';
import { of } from 'rxjs';
import { provideTranslateService } from '@ngx-translate/core';
import { ShellComponent } from './shell.component';
import { ConfigStore } from '../../state/config.store';
import { UiStateService } from '../../services/ui-state.service';
import { NotificationService } from '../../services/notification.service';
import { ActivityFeedComponent } from '../activity-feed/activity-feed.component';
import { ActivityFeedState } from '../../state/activity-feed.state';
import { ActivityService } from '../../services/activity.service';
import { GlobalSearchService } from '../../services/global-search.service';

@Component({ template: '', standalone: true })
class EmptyComponent {}

const mockConfigStore = { isDarkTheme: signal(false) };
const mockUiState = { 
  accessibilityClasses: signal(''),
  showHelp: signal(false),
  showFeedback: signal(false),
  showOnboarding: signal(false),
  showAccessibility: signal(false)
};

describe('ShellComponent', () => {
  let component: ShellComponent;
  let fixture: ComponentFixture<ShellComponent>;

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideTranslateService(),
        provideRouter([{ path: '**', component: EmptyComponent }]),
        { provide: ConfigStore, useValue: mockConfigStore },
        { provide: UiStateService, useValue: mockUiState }],
    })
      .overrideComponent(ShellComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } })
      .compileComponents();

    fixture = TestBed.createComponent(ShellComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => expect(component).toBeTruthy());

  it('should expose configStore and uiState', () => {
    expect(component.configStore).toBe(mockConfigStore);
    expect(component.uiState).toBe(mockUiState);
  });

  it('should apply dark-theme class when isDarkTheme is true', () => {
    mockConfigStore.isDarkTheme.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#content_root').classList).toContain('dark-theme');
  });

  it('should render a semantic main landmark with id main-content', () => {
    const mainEl = fixture.nativeElement.querySelector('main#main-content');
    expect(mainEl).toBeTruthy();
    expect(mainEl.getAttribute('tabindex')).toBe('-1');
  });

  it('should show success notification when emailVerified=true query param is present', async () => {
    const notificationMock = { success: vi.fn(), error: vi.fn() };
    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideTranslateService(),
        provideRouter([{ path: '**', component: EmptyComponent }]),
        { provide: ActivatedRoute, useValue: { queryParams: of({ emailVerified: 'true' }) } },
        { provide: NotificationService, useValue: notificationMock },
        { provide: ConfigStore, useValue: mockConfigStore },
        { provide: UiStateService, useValue: mockUiState }
      ],
    })
      .overrideComponent(ShellComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } })
      .compileComponents();

    const f = TestBed.createComponent(ShellComponent);
    f.detectChanges();
    expect(notificationMock.success).toHaveBeenCalledWith('MSG_SUCCESS_EMAIL_VERIFIED');
  });
});

describe('ShellComponent activity feed defer trigger', () => {
  it('mounts <cos-activity-feed> and sets .open on #activity_feed when ActivityFeedState.open() is called', async () => {
    const mockActivityService = {
      hasMore: signal(false),
      isLoading: signal(false),
      filter: signal('all'),
      filters: ['all'],
      reset: vi.fn(),
      reloadUnreadItems: vi.fn(),
      loadItems: vi.fn(() => of([])),
      loadMore: vi.fn(),
      unreadCount$: vi.fn(() => of(0))
    };

    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
      providers: [
        provideTranslateService(),
        provideRouter([{ path: '**', component: EmptyComponent }]),
        ActivityFeedState,
        GlobalSearchService,
        { provide: ConfigStore, useValue: mockConfigStore },
        { provide: UiStateService, useValue: mockUiState },
        { provide: ActivityService, useValue: mockActivityService }
      ],
    })
      .overrideComponent(ShellComponent, {
        set: { imports: [RouterOutlet, ActivityFeedComponent], schemas: [NO_ERRORS_SCHEMA] }
      })
      .compileComponents();

    const feedState = TestBed.inject(ActivityFeedState);
    const deferFixture = TestBed.createComponent(ShellComponent);
    deferFixture.detectChanges();

    expect(deferFixture.nativeElement.querySelector('#activity_feed')).toBeNull();

    feedState.open();
    deferFixture.detectChanges();
    await deferFixture.whenStable();
    TestBed.flushEffects();
    deferFixture.detectChanges();

    const feedEl = deferFixture.nativeElement.querySelector('#activity_feed') as HTMLElement;
    expect(feedEl).toBeTruthy();
    expect(feedEl.classList).toContain('open');
  });
});
