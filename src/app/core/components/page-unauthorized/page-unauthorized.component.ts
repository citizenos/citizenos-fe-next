import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { UserStore } from '../../state/user.store';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-unauthorized',
  standalone: true,
  imports: [RouterLink, TranslatePipe, IconComponent],
  templateUrl: './page-unauthorized.component.html',
  styleUrl: './page-unauthorized.component.scss'
})
export class PageUnauthorizedComponent {
  readonly userStore = inject(UserStore);
  readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute, { optional: true });

  private getRedirectSuccess(): string | undefined {
    const returnUrl = this.route?.snapshot?.queryParams?.['returnUrl'];
    if (typeof returnUrl === 'string' && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
      return returnUrl;
    }
    if (this.router.url && !this.router.url.includes('/account/')) {
      return this.router.url;
    }
    return undefined;
  }

  openLogin() {
    const queryParams: Record<string, string> = {};
    const redirectSuccess = this.getRedirectSuccess();
    if (redirectSuccess) {
      queryParams['redirectSuccess'] = redirectSuccess;
    }
    this.router.navigate(['/', (this.translate.currentLang() || 'en'), 'account', 'login'], { queryParams });
  }

  openRegister() {
    const queryParams: Record<string, string> = {};
    const redirectSuccess = this.getRedirectSuccess();
    if (redirectSuccess) {
      queryParams['redirectSuccess'] = redirectSuccess;
    }
    this.router.navigate(['/', (this.translate.currentLang() || 'en'), 'account', 'signup'], { queryParams });
  }
}
