import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  computed,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { PublicGroupService } from '../../../core/services/public-group.service';
import { UserStore } from '../../../core/state/user.store';
import { GroupCardComponent } from '../../../shared/components/group-card/group-card.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ListFilterToolbarComponent, FilterConfig } from '../../../shared/components/list-filter-toolbar/list-filter-toolbar.component';
import { ActivitiesButtonComponent } from '../../../shared/components/activities-button/activities-button.component';
import { PageListHeaderComponent } from '../../../shared/components/page-list-header/page-list-header.component';
import { countries } from '../../../core/constants/countries';
import { languages } from '../../../core/constants/all-languages';


@Component({
  selector: 'cos-public-groups',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    GroupCardComponent,
    PaginationComponent,
    ListFilterToolbarComponent,
    ActivitiesButtonComponent,
    PageListHeaderComponent
  ],
  template: `
    <div class="page_content">
      <app-page-list-header>
        <span title>{{ 'VIEWS.PUBLIC_GROUPS.TITLE' | translate }}</span>
        @if (isAuthenticated()) {
          <cos-activities-button activities></cos-activities-button>
        }
      </app-page-list-header>

      <app-list-filter-toolbar
        [filters]="filterConfigs()"
        [searchPlaceholder]="'VIEWS.PUBLIC_GROUPS.PLACEHOLDER_SEARCH' | translate"
        [searchValue]="searchValue()"
        (filterChange)="onFilterChange($event)"
        (searchChange)="onSearch($event)"
      ></app-list-filter-toolbar>

      <div class="groups_content">
        @for (group of groups(); track group.id) {
          <cos-group-card [group]="group" mode="public"></cos-group-card>
        } @empty {
          <div class="no_groups">
            <div class="no_groups_heading">{{ 'VIEWS.PUBLIC_GROUPS.HEADING_GET_STARTED' | translate }}</div>
            <div class="no_groups_desc">{{ 'VIEWS.PUBLIC_GROUPS.HEADING_NO_RESUTS' | translate }}</div>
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
  styleUrl: './public-groups.component.scss'
})
export class PublicGroupsComponent {
  private groupService = inject(PublicGroupService);
  private userStore = inject(UserStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private readonly filterKeys = ['visibility', 'orderBy', 'country', 'language'] as const;
  private initializedFromRoute = false;

  isAuthenticated = this.userStore.isAuthenticated;

  searchValue = signal('');
  currentPage = signal(1);

  private sortedCountries = [...countries].sort((a, b) => a.name.localeCompare(b.name));
  private sortedLanguages = [...languages].sort((a, b) => a.name.localeCompare(b.name));

  groups = this.groupService.items;
  totalPages = this.groupService.totalPages;

  private selectedFilters = signal<Record<string, string>>({});

  constructor() {
    this.hydrateFromParams(this.route.snapshot?.queryParams || {});
    this.initializedFromRoute = true;

    this.route.queryParams?.pipe(takeUntilDestroyed()).subscribe(params => {
      this.hydrateFromParams(params || {});
    });
  }

  private hydrateFromParams(params: Record<string, string | undefined>) {
    const nextFilters: Record<string, string> = {};
    for (const key of this.filterKeys) {
      if (params[key]) {
        nextFilters[key] = params[key]!;
      }
    }
    const nextSearch = params['search'] || params['name'] || '';
    const nextPage = Math.max(1, parseInt(params['page'] || '1', 10) || 1);

    const sameFilters =
      JSON.stringify(nextFilters) === JSON.stringify(this.selectedFilters());
    if (this.initializedFromRoute && sameFilters && nextSearch === this.searchValue() && nextPage === this.currentPage()) {
      return;
    }

    this.selectedFilters.set(nextFilters);
    this.searchValue.set(nextSearch);
    this.currentPage.set(nextPage);
    if (this.initializedFromRoute || Object.keys(nextFilters).length > 0 || nextSearch || nextPage > 1) {
      this.applyFilters(nextPage);
    }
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
    const visibilityItems: FilterConfig['items'] = [
      { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.ALL', value: 'all' },
    ];
    if (this.isAuthenticated()) {
      visibilityItems.push({ title: 'VIEWS.PUBLIC_GROUPS.FILTERS.FAVOURITED', value: 'favourite' });
    }
    return [
      {
        key: 'visibility',
        placeholder: 'VIEWS.PUBLIC_GROUPS.FILTERS.VISIBILITY',
        selectedValue: sel['visibility'] ?? '',
        items: visibilityItems,
      },
      {
        key: 'orderBy',
        placeholder: 'VIEWS.PUBLIC_GROUPS.FILTERS.ORDER',
        selectedValue: sel['orderBy'] ?? '',
        items: [
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.ALL', value: 'all' },
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.ORDER_RECENT_ACTIVITY', value: 'activity' },
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.MOST_ACTIVITIES', value: 'activityCount' },
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.MOST_PARTICIPANTS', value: 'memberCount' },
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.MOST_RECENT', value: 'createdAt' },
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.MOST_TOPICS', value: 'topicCount' },
        ],
      },
      {
        key: 'country',
        placeholder: 'VIEWS.PUBLIC_GROUPS.FILTERS.COUNTRY',
        selectedValue: sel['country'] ?? '',
        items: [
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.ALL', value: 'all' },
          ...this.sortedCountries.map(c => ({ title: c.name, value: c.name })),
        ],
      },
      {
        key: 'language',
        placeholder: 'VIEWS.PUBLIC_GROUPS.FILTERS.LANGUAGE',
        selectedValue: sel['language'] ?? '',
        items: [
          { title: 'VIEWS.PUBLIC_GROUPS.FILTERS.ALL', value: 'all' },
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
    this.groupService.reset();
    const f = this.selectedFilters();

    if (f['visibility'] === 'favourite') {
      this.groupService.setParam('favourite', true);
    }

    if (f['orderBy']) {
      this.groupService.setParam('orderBy', f['orderBy']);
      this.groupService.setParam('order', 'desc');
    }

    if (f['country']) this.groupService.setParam('country', f['country']);
    if (f['language']) this.groupService.setParam('language', f['language']);
    if (this.searchValue()) this.groupService.setParam('name', this.searchValue());
    if (page > 1) {
      this.groupService.loadPage(page);
    }
  }

  onSearch(value: string) {
    if (value === this.searchValue()) return;
    this.searchValue.set(value);
    this.currentPage.set(1);
    this.groupService.setParam('name', value || undefined);
    this.syncQueryParams();
  }

  onPageChange(page: number) {
    this.currentPage.set(page);
    this.groupService.loadPage(page);
    this.syncQueryParams();
  }
}
