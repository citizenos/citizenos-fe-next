import { Component, output, signal, computed, inject, ChangeDetectionStrategy, effect, model, input, OnInit } from '@angular/core';
import { TranslatePipe, TranslateDirective, TranslateService } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { UpperCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Topic } from '../../../core/interfaces/topic';
import { Group } from '../../../core/interfaces/group';
import { TopicService } from '../../../core/services/topic.service';
import { TopicMemberGroupService } from '../../../core/services/topic-member-group.service';
import { CountryService } from '../../../core/services/country.service';
import { LanguageService } from '../../../core/services/language.service';
import { DropdownComponent } from '../dropdown/dropdown.component';
import { IconComponent } from '../icon/icon.component';
import { TooltipComponent } from '../tooltip/tooltip.component';

export interface TopicMemberGroup {
  id: string;
  name: string;
  level?: string;
  visibility?: string;
  [key: string]: unknown;
}

@Component({
  selector: 'cos-topic-settings-panel',
  standalone: true,
  imports: [
    TranslatePipe,
    TranslateDirective,
    FormsModule,
    UpperCasePipe,
    RouterLink,
    DropdownComponent,
    IconComponent,
    TooltipComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topic-settings-panel.component.html',
  styleUrl: './topic-settings-panel.component.scss'
})
export class TopicSettingsPanelComponent implements OnInit {
  private topicService = inject(TopicService);
  private topicMemberGroupService = inject(TopicMemberGroupService);
  private countryService = inject(CountryService);
  private languageService = inject(LanguageService);
  public translate = inject(TranslateService);
  private loadedGroupsTopicId: string | null = null;

  topic = model<Topic>({} as Topic);
  groups = model<Group[]>([]);
  isCreatedFromGroup = input<boolean>(false);
  lockedVisibility = input<'public' | 'private' | null>(null);

  effectiveLockedVisibility = computed<'public' | 'private' | null>(
    () => this.lockedVisibility() ?? (this.isCreatedFromGroup() ? 'private' : null)
  );

  visibilityChange = output<string>();
  categoriesChange = output<string[]>();
  countryChange = output<string>();
  languageChange = output<string>();
  groupsAdded = output<TopicMemberGroup[]>();
  groupRemoved = output<TopicMemberGroup>();

  visibility = signal('private');
  categories = signal<string[]>([]);
  country = signal<string | null>(null);
  language = signal<string | null>(null);
  addedGroups = signal<TopicMemberGroup[]>([]);

  categoryKeys = Object.keys(this.topicService.CATEGORIES);
  countries = this.countryService.countries;
  languages = this.languageService.languages;
  LEVELS = ['read', 'edit', 'admin'];

  availableGroups = signal<Group[]>([]);

  constructor() {
    effect(() => {
      const t = this.topic();
      if (t && t.id) {
        const locked = this.effectiveLockedVisibility();
        if (locked) {
          this.visibility.set(locked);
        } else {
          this.visibility.set(t.visibility || 'private');
        }
        this.categories.set([...(t.categories || [])]);
        this.country.set(t.country || null);
        this.language.set(t.language || null);
        if (this.loadedGroupsTopicId !== t.id) {
          this.loadedGroupsTopicId = t.id;
          const groupRows = (t.members?.groups as { rows?: TopicMemberGroup[]; count?: number } | undefined)?.rows;
          const groupCount = (t.members?.groups as { count?: number } | undefined)?.count ?? 0;
          if (Array.isArray(groupRows) && groupRows.length > 0) {
            this.addedGroups.set([...groupRows]);
          } else if (groupCount > 0) {
            this.topicMemberGroupService.loadItems(t.id).subscribe({
              next: (res) => {
                const rows = Array.isArray(res) ? res : ((res as { rows?: TopicMemberGroup[] })?.rows || []);
                this.addedGroups.set(rows as unknown as TopicMemberGroup[]);
              },
              error: () => { /* ignore */ }
            });
          }
        }
      }
    }, { allowSignalWrites: true });

    effect(() => {
      this.availableGroups.set(this.groups());
    });

    effect(() => {
      const locked = this.effectiveLockedVisibility();
      if (locked) {
        this.visibility.set(locked);
        this.visibilityChange.emit(locked);
      }
    }, { allowSignalWrites: true });
  }

  ngOnInit(): void {
    const locked = this.effectiveLockedVisibility();
    if (locked) {
      this.visibility.set(locked);
      this.visibilityChange.emit(locked);
    }
  }

  isVisibilityOptionDisabled(option: 'public' | 'private'): boolean {
    const locked = this.effectiveLockedVisibility();
    return !!locked && locked !== option;
  }

  setVisibility(v: string) {
    if (this.isVisibilityOptionDisabled(v as 'public' | 'private')) return;
    this.visibility.set(v);
    this.visibilityChange.emit(v);
  }

  toggleCategory(category: string) {
    this.categories.update(cats => {
      const idx = cats.indexOf(category);
      if (idx > -1) {
        return cats.filter(c => c !== category);
      } else if (cats.length < this.topicService.CATEGORIES_COUNT_MAX) {
        return [...cats, category];
      }
      return cats;
    });
    this.categoriesChange.emit(this.categories());
  }

  onCountryChange(c: string) {
    this.country.set(c);
    this.countryChange.emit(c);
  }

  onLanguageChange(l: string) {
    this.language.set(l);
    this.languageChange.emit(l);
  }

  isGroupAdded(group: Group): boolean {
    return this.addedGroups().some(g => g.id === group.id);
  }

  addGroup(group: Group) {
    if (!this.isGroupAdded(group)) {
      const newGroup: TopicMemberGroup = { ...group, level: 'read' };
      this.addedGroups.update(gs => [...gs, newGroup]);
      this.groupsAdded.emit(this.addedGroups());
    }
  }

  removeGroup(group: TopicMemberGroup) {
    this.addedGroups.update(gs => gs.filter(g => g.id !== group.id));
    this.groupRemoved.emit(group);
  }

  setGroupLevel(group: TopicMemberGroup, level: string) {
    this.addedGroups.update(gs =>
      gs.map(g => (g.id === group.id ? { ...g, level } : g))
    );
    this.groupsAdded.emit(this.addedGroups());
  }
}
