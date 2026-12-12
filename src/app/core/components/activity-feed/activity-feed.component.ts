import { Component, ChangeDetectionStrategy, inject, signal, DestroyRef, ElementRef, HostListener, PLATFORM_ID, effect, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, switchMap, tap, combineLatest, map, of } from 'rxjs';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { ActivityService, ActivityGroup } from '../../services/activity.service';
import { ActivityFeedState } from '../../state/activity-feed.state';
import { ActivityItemComponent } from '../../../shared/components/activity-item/activity-item.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { TourItemDirective } from '../../../shared/directives/tour-item.directive';
import { DropdownComponent } from '../../../shared/components/dropdown/dropdown.component';

@Component({
  selector: 'cos-activity-feed',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, TranslateDirective, ActivityItemComponent, IconComponent, DropdownComponent, TourItemDirective],
  templateUrl: './activity-feed.component.html',
  styleUrls: ['./activity-feed.component.scss']
})
export class ActivityFeedComponent {
  readonly feedState = inject(ActivityFeedState);
  readonly activityService = inject(ActivityService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  private resultsArea = viewChild<ElementRef<HTMLElement>>('resultsArea');
  private loadMoreSentinel = viewChild<ElementRef<HTMLElement>>('loadMoreSentinel');
  private consecutiveEmptyPages = 0;

  readonly activities = signal<ActivityGroup[]>([]);
  readonly hasMore = this.activityService.hasMore;
  readonly isLoading = this.activityService.isLoading;

  get feedType(): string {
    if (this.feedState.groupId()) return 'group';
    if (this.feedState.topicId()) return 'topic';
    return 'global';
  }

  constructor() {
    // Single reactive pipeline to handle feed opening, context changes, and filtering
    combineLatest([
      toObservable(this.feedState.isOpen),
      toObservable(this.feedState.groupId),
      toObservable(this.feedState.topicId),
      toObservable(this.activityService.filter)
    ]).pipe(
      map(([isOpen, groupId, topicId, filterVal]) => ({
        isOpen,
        groupId,
        topicId,
        include: (!groupId && !topicId && filterVal !== 'all') ? filterVal : null
      })),
      distinctUntilChanged((a, b) =>
        a.isOpen === b.isOpen &&
        a.groupId === b.groupId &&
        a.topicId === b.topicId &&
        a.include === b.include
      ),
      switchMap(({ isOpen, groupId, topicId, include }) => {
        if (!isOpen) {
          this.activities.set([]);
          this.consecutiveEmptyPages = 0;
          return of([]);
        }
        this.activities.set([]);
        this.consecutiveEmptyPages = 0;
        this.activityService.reset();
        this.resultsArea()?.nativeElement.scrollTo?.({ top: 0 });
        return this.activityService.loadItems({
          groupId,
          topicId,
          include
        }).pipe(catchError(() => of([])));
      }),
      tap(page => {
        if (this.feedState.isOpen()) {
          let addedCount = 0;
          this.activities.update(prev => {
            const seen = new Set(prev.map(g => g.referer));
            const uniqueNew = page.filter(g => !seen.has(g.referer));
            addedCount = uniqueNew.length;
            return [...prev, ...uniqueNew];
          });
          this.consecutiveEmptyPages = addedCount === 0 ? this.consecutiveEmptyPages + 1 : 0;
          if (isPlatformBrowser(this.platformId) && typeof requestAnimationFrame !== 'undefined') {
            requestAnimationFrame(() => {
              if (this.feedState.isOpen() && this.hasMore() && !this.isLoading() && this.consecutiveEmptyPages < 3) {
                const el = this.resultsArea()?.nativeElement;
                if (el && el.clientHeight > 0 && el.scrollHeight <= el.clientHeight + 200) {
                  this.activityService.loadMore();
                }
              }
            });
          }
        }
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();

    effect((onCleanup) => {
      const isOpen = this.feedState.isOpen();
      const resultsAreaEl = this.resultsArea()?.nativeElement;
      const sentinelEl = this.loadMoreSentinel()?.nativeElement;
      if (!isOpen || !resultsAreaEl || !sentinelEl || !isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') {
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some(entry => entry.isIntersecting)) {
            this.triggerLoadMore();
          }
        },
        { root: resultsAreaEl, rootMargin: '200px' }
      );
      observer.observe(sentinelEl);
      onCleanup(() => observer.disconnect());
    });
  }

  filterActivities(filter: string) {
    this.activityService.filter.set(filter);
  }

  private triggerLoadMore(): void {
    if (this.feedState.isOpen() && this.hasMore() && !this.isLoading() && this.consecutiveEmptyPages < 3) {
      this.activityService.loadMore();
    }
  }

  onScroll(event: Event): void {
    const el = event.target as HTMLElement;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 200) {
      this.triggerLoadMore();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.feedState.isOpen()) {
      this.close();
    }
  }

  close(): void {
    this.activityService.reset();
    this.activityService.reloadUnreadItems();
    this.feedState.close();
  }
}
