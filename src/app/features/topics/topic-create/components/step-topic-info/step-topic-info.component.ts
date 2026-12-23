import { Component, input, output, signal, computed, effect, inject, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { take, switchMap } from 'rxjs';

import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../../../shared';
import { TranslatePipe } from '@ngx-translate/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Topic } from '../../../../../core/interfaces/topic';
import { ImageUploadComponent } from '../../../../../shared/components/image-upload/image-upload.component';
import { EtherpadDirective } from '../../../../../shared/directives/etherpad.directive';
import { TopicAttachmentsComponent } from '../../../../../shared/components/topic-attachments/topic-attachments.component';
import { TooltipComponent } from '../../../../../shared/components/tooltip/tooltip.component';
import { ConfigStore } from '../../../../../core/state/config.store';
import { TopicService } from '../../../../../core/services/topic.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { DialogService } from '../../../../../shared/dialog';
import { ConfirmDialogComponent } from '../../../../../shared/components/confirm-dialog/confirm-dialog.component';
import { isAllowedOriginUrl } from '../../../../../core/utils/url-validation';

@Component({
  selector: 'cos-step-topic-info',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    ImageUploadComponent,
    IconComponent,
    EtherpadDirective,
    TopicAttachmentsComponent,
    TooltipComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './step-topic-info.component.html',
  styleUrl: './step-topic-info.component.scss'
})
export class StepTopicInfoComponent implements OnInit {
  private sanitizer = inject(DomSanitizer);
  private configStore = inject(ConfigStore);
  private topicService = inject(TopicService, { optional: true });
  private dialog = inject(DialogService, { optional: true });
  private notification = inject(NotificationService, { optional: true });

  topic = input<Partial<Topic>>({
    title: '',
    intro: '',
    description: '<html><head></head><body></body></html>',
    visibility: 'private',
    categories: [],
    status: 'draft'
  });
  topicUpdate = output<Partial<Topic>>();
  imageFileUpdate = output<File | null>();
  descriptionOpened = output<void>();
  padRefreshed = output<string>();
  restoreRevision = output<number>();

  private _padUrlFetchedAt = 0;
  private padUrlOverride = signal<string | null>(null);
  effectivePadUrl = computed(() => this.padUrlOverride() || this.topic().padUrl || '');

  titleLimit = 100;
  introLimit = 500;

  block = signal({
    headerImage: false,
    title: false,
    intro: false,
    description: false
  });

  constructor() {
    effect(() => {
      this.syncBlocksFromTopic(this.topic());
    });
  }

  ngOnInit() {
    this.syncBlocksFromTopic(this.topic());
  }

  private syncBlocksFromTopic(t: Partial<Topic>) {
    if (t.padUrl && this._padUrlFetchedAt === 0) {
      this._padUrlFetchedAt = Date.now();
    }
    let openedDescription = false;
    this.block.update(b => {
      const updates = { ...b };
      if (t.imageUrl) updates.headerImage = true;
      if (t.title) updates.title = true;
      if (t.intro) updates.intro = true;
      if (t.description) {
        const hasText = !!t.description.replace(/<[^>]*>/g, '').trim();
        if (hasText && !b.description) {
          updates.description = true;
          openedDescription = true;
        }
      }
      return updates;
    });
    if (openedDescription) {
      this.descriptionOpened.emit();
    }
  }

  // Cached so Angular doesn't see a new object on every render and reload the iframe
  private _cachedPadUrl = '';
  private _cachedSafeUrl!: SafeResourceUrl;

  sanitizeURL(): SafeResourceUrl {
    const padUrl = this.effectivePadUrl();
    if (
      padUrl &&
      padUrl !== this._cachedPadUrl &&
      isAllowedOriginUrl(padUrl, this.configStore.etherpad.baseUrl())
    ) {
      this._cachedPadUrl = padUrl;
      this._cachedSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(padUrl);
    }
    if (!this._cachedSafeUrl) {
      this._cachedSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl('about:blank');
    }
    return this._cachedSafeUrl;
  }

  toggleBlock(name: keyof ReturnType<typeof this.block>) {
    const wasOpen = this.block()[name];
    this.block.update(b => ({ ...b, [name]: !b[name] }));
    if (name === 'description' && !wasOpen) {
      this.descriptionOpened.emit();
      const t = this.topic();
      const padUrl = this.effectivePadUrl();
      const isStale = !padUrl || Date.now() - this._padUrlFetchedAt > 4 * 60 * 1000;
      if (t.id && this.topicService && isStale) {
        this.topicService.get(t.id).pipe(take(1)).subscribe({
          next: (refreshed) => {
            if (refreshed?.padUrl) {
              this._padUrlFetchedAt = Date.now();
              this._cachedPadUrl = '';
              this.padUrlOverride.set(refreshed.padUrl);
              this.padRefreshed.emit(refreshed.padUrl);
            }
          }
        });
      }
    }
  }

  onRestoreRevision(rev: number) {
    const topicId = this.topic().id;
    if (!topicId || !Number.isInteger(rev) || rev < 0 || !this.topicService || !this.dialog) {
      return;
    }
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        level: 'warn',
        heading: 'MODALS.TOPIC_RESTORE_REVISION_HEADING',
        description: 'MODALS.TOPIC_RESTORE_REVISION_DESCRIPTION',
        confirmBtn: 'MODALS.TOPIC_RESTORE_REVISION_BTN_YES',
        closeBtn: 'MODALS.TOPIC_RESTORE_REVISION_BTN_NO'
      }
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((confirmed) => {
      if (confirmed !== true || !this.topicService) {
        return;
      }
      this.topicService.revert(topicId, rev).pipe(
        take(1),
        switchMap(() => this.topicService!.get(topicId).pipe(take(1)))
      ).subscribe({
        next: (refreshed) => {
          this.restoreRevision.emit(rev);
          if (refreshed?.padUrl) {
            this._padUrlFetchedAt = Date.now();
            this._cachedPadUrl = '';
            this.padUrlOverride.set(refreshed.padUrl);
            this.padRefreshed.emit(refreshed.padUrl);
          }
        },
        error: () => {
          this.notification?.error('VIEWS.TOPIC_CREATE.ERROR_SAVE_FAILED');
        }
      });
    });
  }

  onUpdate(updates: Partial<Topic>) {
    this.topicUpdate.emit(updates);
  }

  onImageChange(file: File | null) {
    this.imageFileUpdate.emit(file);
  }

  deleteTopicImage() {
    this.onUpdate({ imageUrl: null });
    this.imageFileUpdate.emit(null);
  }
}
