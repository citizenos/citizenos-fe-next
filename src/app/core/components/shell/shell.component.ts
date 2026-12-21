import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { ConfigStore } from '../../state/config.store';
import { NotificationService } from '../../services/notification.service';
import { NavComponent } from './nav/nav.component';
import { GlobalSearchPanelComponent } from './global-search-panel/global-search-panel.component';
import { ActivityFeedComponent } from '../activity-feed/activity-feed.component';
import { HelpComponent } from './help/help.component';
import { FeedbackComponent } from './feedback/feedback.component';
import { OnboardingComponent } from './onboarding/onboarding.component';
import { AccessibilityMenuComponent } from './accessibility-menu/accessibility-menu.component';
import { UiStateService } from '../../services/ui-state.service';
import { ActivityFeedState } from '../../state/activity-feed.state';
import { GlobalSearchService } from '../../services/global-search.service';
import { TourComponent } from '../../../shared/components/tour/tour.component';
import { SiteNotificationComponent } from '../../../shared/components/site-notification/site-notification.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    NavComponent,
    GlobalSearchPanelComponent,
    ActivityFeedComponent,
    HelpComponent,
    FeedbackComponent,
    OnboardingComponent,
    AccessibilityMenuComponent,
    TourComponent,
    SiteNotificationComponent
  ],
  template: `
    <div id="content_root" [class]="uiState.accessibilityClasses()" [class.dark-theme]="configStore.isDarkTheme()">
      <cos-site-notification></cos-site-notification>
      <cos-nav />
      <main id="main-content" tabindex="-1">
        <router-outlet></router-outlet>
      </main>
      @defer (on idle; when globalSearch.showSearch()) {
        <cos-global-search-panel></cos-global-search-panel>
      }
      @defer (on idle; when activityFeedState.isOpen()) {
        <cos-activity-feed></cos-activity-feed>
      }
      @defer (when uiState.showHelp()) {
        <cos-help></cos-help>
      }
      @defer (when uiState.showFeedback()) {
        <cos-feedback></cos-feedback>
      }
      @defer (when uiState.showOnboarding()) {
        <cos-onboarding></cos-onboarding>
      }
      @defer (when uiState.showAccessibility()) {
        <cos-accessibility-menu></cos-accessibility-menu>
      }
      @defer (on idle) {
        <cos-tour></cos-tour>
      }
    </div>
  `,
  styleUrl: './shell.component.scss'
})
export class ShellComponent {
  configStore = inject(ConfigStore);
  uiState = inject(UiStateService);
  activityFeedState = inject(ActivityFeedState);
  globalSearch = inject(GlobalSearchService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private notification = inject(NotificationService);

  constructor() {
    this.route.queryParams?.pipe(takeUntilDestroyed()).subscribe(params => {
      if (params?.['emailVerified'] === 'true') {
        this.notification.success('MSG_SUCCESS_EMAIL_VERIFIED');
        this.router.navigate([], {
          queryParams: { emailVerified: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
          relativeTo: this.route
        });
      } else if (params?.['error'] === 'emailVerificationFailed') {
        this.notification.error('MSG_ERROR_EMAIL_VERIFICATION_FAILED');
        this.router.navigate([], {
          queryParams: { error: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
          relativeTo: this.route
        });
      }
    });
  }
}
