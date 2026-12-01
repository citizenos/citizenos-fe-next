import { Component, signal, ViewChild, ElementRef, AfterViewInit, OnDestroy, inject, ChangeDetectionStrategy, model } from '@angular/core';
import { NgClass, UpperCasePipe } from '@angular/common';
import { TranslateDirective } from '@ngx-translate/core';
import { Topic } from '../../../../../core/interfaces/topic';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { timer, take } from 'rxjs';
import { IconComponent } from '../../../../../shared/components/icon/icon.component';
import { sanitizeHtml } from '../../../../../core/utils/sanitize-html';

@Component({
  selector: 'app-topic-content',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, UpperCasePipe, TranslateDirective, IconComponent],
  templateUrl: './topic-content.component.html',
  styleUrls: ['./topic-content.component.scss']
})
export class TopicContentComponent implements AfterViewInit, OnDestroy {
  private sanitizer = inject(DomSanitizer);

  topic = model.required<Topic>();
  tabTablet = model<string>('');

  @ViewChild('topicText') topicTextEl?: ElementRef<HTMLElement>;

  readMoreButton = signal(false);
  readMore = signal(false);

  private resizeObserver?: ResizeObserver;

  ngAfterViewInit() {
    if (this.topicTextEl?.nativeElement) {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.target.scrollHeight >= 320) {
            this.readMoreButton.set(true);
          }
        }
      });
      this.resizeObserver.observe(this.topicTextEl.nativeElement);
      
      // Initial check just in case
      if (this.topicTextEl.nativeElement.scrollHeight >= 320) {
        this.readMoreButton.set(true);
      }
    }
  }

  ngOnDestroy() {
    this.resizeObserver?.disconnect();
  }

  toggleReadMore() {
    this.readMore.update(v => !v);
    if (!this.readMore()) {
      timer(200).pipe(take(1)).subscribe(() => {
        this.topicTextEl?.nativeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest'
        });
      });
    }
  }

  getSafeHtml(html: string | null): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(sanitizeHtml(html));
  }
}
