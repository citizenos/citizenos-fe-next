import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  computed,
  debounced,
  effect,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateDirective } from '@ngx-translate/core';
import { PublicTopicService } from '../../../core/services/public-topic.service';
import { TopicCardComponent } from '../../../shared/components/topic-card/topic-card.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ListFilterToolbarComponent, FilterConfig } from '../../../shared/components/list-filter-toolbar/list-filter-toolbar.component';
import { ActivitiesButtonComponent } from '../../../shared/components/activities-button/activities-button.component';
import { PageListHeaderComponent } from '../../../shared/components/page-list-header/page-list-header.component';
import { TOPIC_STATUSES, TOPIC_CATEGORIES } from '../../../core/constants/topic.constants';

import { countries } from '../../../core/constants/countries';
import { languages } from '../../../core/constants/all-languages';

@Component({
  selector: 'cos-public-topics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    TranslateDirective,
    TopicCardComponent,
    PaginationComponent,
    ListFilterToolbarComponent,
    ActivitiesButtonComponent,
    PageListHeaderComponent
  ],
  template: `
    <div class="page_content">
      <app-page-list-header>
        <span title translate="COMPONENTS.PUBLIC_TOPICS.HEADER"></span>
        <cos-activities-button activities></cos-activities-button>
      </app-page-list-header>

      <app-list-filter-toolbar
        [filters]="filterConfigs()"
        [filtersExtra]="filterExtraConfigs()"
        [searchPlaceholder]="'COMPONENTS.PUBLIC_TOPICS.PLACEHOLDER_SEARCH' | translate"
        [searchValue]="searchValue()"
        (filterChange)="onFilterChange($event)"
        (searchChange)="onSearch($event)"
      ></app-list-filter-toolbar>

      <div class="topics_content">
        @for (topic of topics(); track topic.id) {
          <cos-topic-card [topic]="topic"></cos-topic-card>
        } @empty {
          <div class="no_topics">
            <div class="no_topics_heading" translate="VIEWS.MY.NO_RESULTS_FOUND_TITLE"></div>
          </div>
        }
      </div>

      <div class="pagination_wrap">
        <cos-pagination
          [page]="currentPage()"
          [totalPages]="totalPages()"
          (selectPage)="onPageChange($event)"
        ></cos-pagination>
      </div>
    </div>
  `,
  styleUrl: './public-topics.component.scss'
})
export class PublicTopicsComponent {
  private topicService = inject(PublicTopicService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private readonly filterKeys = ['status', 'category', 'orderBy', 'country', 'language'] as const;
  private sortedCountries = [...countries].sort((a, b) => a.name.localeCompare(b.name));
  private sortedLanguages = [...languages].sort((a, b) => a.name.localeCompare(b.name));
  private lastSearch = '';
  private initializedFromRoute = false;

  searchValue = signal('');
  debouncedSearch = debounced(this.searchValue, 300);
  currentPage = signal(1);

  topics = this.topicService.items;
  totalPages = this.topicService.totalPages;

  private selectedFilters = signal<Record<string, string>>({});

  constructor() {
    this.hydrateFromParams(this.route.snapshot?.queryParams || {});
    this.lastSearch = this.searchValue();
    this.initializedFromRoute = true;

    this.route.queryParams?.pipe(takeUntilDestroyed()).subscribe(params => {
      this.hydrateFromParams(params || {});
    });

    effect(() => {
      const search = this.debouncedSearch.value();
      if (!this.initializedFromRoute || search === this.lastSearch) return;
      this.lastSearch = search;
      untracked(() => {
        this.currentPage.set(1);
        this.applyFilters(1);
        this.syncQueryParams();
      });
    });
  }

  private hydrateFromParams(params: Record<string, string | undefined>) {
    const nextFilters: Record<string, string> = {};
    for (const key of this.filterKeys) {
      if (params[key]) {
        nextFilters[key] = params[key]!;
      }
    }
    const nextSearch = params['search'] || '';
    const nextPage = Math.max(1, parseInt(params['page'] || '1', 10) || 1);

    const sameFilters =
      JSON.stringify(nextFilters) === JSON.stringify(this.selectedFilters());
    if (this.initializedFromRoute && sameFilters && nextSearch === this.searchValue() && nextPage === this.currentPage()) {
      return;
    }

    this.selectedFilters.set(nextFilters);
    this.searchValue.set(nextSearch);
    this.lastSearch = nextSearch;
    this.currentPage.set(nextPage);
    this.applyFilters(nextPage);
  }

  private syncQueryParams() {
    const f = this.selectedFilters();
    const queryParams: Record<string, string | number | null> = {};
    for (const key of this.filterKeys) {
      queryParams[key] = f[key] || null;
    }
    const search = this.searchValue();
    queryParams['search'] = search || null;
    const page = this.currentPage();
    queryParams['page'] = page > 1 ? page : null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  filterConfigs = computed<FilterConfig[]>(() => {
    const sel = this.selectedFilters();
    return [
      {
        key: 'status',
        placeholder: 'COMPONENTS.PUBLIC_TOPICS.FILTER_STATUS',
        selectedValue: sel['status'] ?? '',
        items: [
          { title: 'TXT_TOPIC_STATUS_ALL', value: 'all' },
          { title: 'COMPONENTS.PUBLIC_TOPICS.FILTER_TOPICS_MODERATED', value: 'showModerated' },
          ...Object.keys(TOPIC_STATUSES).map(s => ({ title: `TXT_TOPIC_STATUS_${s.toUpperCase()}`, value: s })),
        ],
      },
      {
        key: 'category',
        placeholder: 'COMPONENTS.PUBLIC_TOPICS.FILTER_CATEGORIES',
        selectedValue: sel['category'] ?? '',
        items: [
          { title: 'TXT_TOPIC_CATEGORY_ALL', value: 'all' },
          ...Object.keys(TOPIC_CATEGORIES).map(c => ({ title: `TXT_TOPIC_CATEGORY_${c.toUpperCase()}`, value: c })),
        ],
      },
      {
        key: 'orderBy',
        placeholder: 'VIEWS.MY_TOPICS.FILTER_ORDER',
        selectedValue: sel['orderBy'] ?? '',
        items: [
          { title: 'VIEWS.MY_TOPICS.FILTER_ALL', value: 'all' },
          { title: 'VIEWS.MY_TOPICS.FILTERS.ORDER_MOST_PARTICIPANTS', value: 'membersCount' },
          { title: 'VIEWS.MY_TOPICS.FILTERS.ORDER_MOST_RECENT', value: 'created' },
        ],
      },
    ];
  });

  filterExtraConfigs = computed<FilterConfig[]>(() => {
    const sel = this.selectedFilters();
    return [
      {
        key: 'country',
        placeholder: 'COMPONENTS.PUBLIC_TOPICS.FILTER_COUNTRY',
        selectedValue: sel['country'] ?? '',
        items: [
          { title: 'VIEWS.MY_TOPICS.FILTER_ALL', value: 'all' },
          ...this.sortedCountries.map(c => ({ title: c.name, value: c.name })),
        ],
      },
      {
        key: 'language',
        placeholder: 'COMPONENTS.PUBLIC_TOPICS.FILTER_LANGUAGE',
        selectedValue: sel['language'] ?? '',
        items: [
          { title: 'VIEWS.MY_TOPICS.FILTER_ALL', value: 'all' },
          ...this.sortedLanguages.map(l => ({ title: l.name, value: l.name })),
        ],
      },
    ];
  });

  onFilterChange(event: { key: string; value: string }) {
    const val = event.value === 'all' ? '' : event.value;
    this.selectedFilters.update(f => {
      const next = { ...f };
      if (val) next[event.key] = val;
      else delete next[event.key];
      return next;
    });
    this.currentPage.set(1);
    this.applyFilters(1);
    this.syncQueryParams();
  }

  private applyFilters(page = 1) {
    this.topicService.reset();
    const f = this.selectedFilters();

    if (f['status'] === 'showModerated') {
      this.topicService.setParam('showModerated', 'showModerated');
    } else if (f['status']) {
      this.topicService.setParam('statuses', [f['status']]);
    }

    if (f['category']) this.topicService.setParam('categories', [f['category']]);
    if (f['country']) this.topicService.setParam('country', f['country']);
    if (f['language']) this.topicService.setParam('language', f['language']);
    if (f['orderBy']) {
      this.topicService.setParam('orderBy', f['orderBy']);
      this.topicService.setParam('order', 'desc');
    }
    if (this.searchValue()) this.topicService.setParam('search', this.searchValue());
    if (page > 1) {
      this.topicService.loadPage(page);
    }
  }

  onSearch(value: string) {
    if (value === this.searchValue()) return;
    this.searchValue.set(value);
  }

  onPageChange(page: number) {
    this.currentPage.set(page);
    this.topicService.loadPage(page);
    this.syncQueryParams();
  }
}
