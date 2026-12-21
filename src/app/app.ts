import { Component, effect, inject, DOCUMENT } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfigStore } from './core/state/config.store';
import { TranslatePipe } from '@ngx-translate/core';
import { SeoService } from './core/services/seo.service';
import { UiStateService } from './core/services/ui-state.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, TranslatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private configStore = inject(ConfigStore);
  private uiState = inject(UiStateService);
  private document = inject(DOCUMENT);
  private seoService = inject(SeoService);

  constructor() {
    this.seoService.setPageTitle();
    this.seoService.updateMeta();
    effect(() => {
      const acc = this.uiState.accessibility();
      const configFontSize = this.configStore.fontSize();
      const theme = this.configStore.theme();
      const effectiveTextSize = acc.text || (configFontSize !== 'medium' ? configFontSize : '');
      const isHighContrast = acc.contrast === 'high_contrast';

      for (const el of [this.document.documentElement, this.document.body]) {
        if (!el) continue;
        el.classList.remove('large', 'extra_large', 'high_contrast');
        if (effectiveTextSize === 'large' || effectiveTextSize === 'extra_large') {
          el.classList.add(effectiveTextSize);
        }
        if (isHighContrast) {
          el.classList.add('high_contrast');
        }
      }

      // Handle theme
      this.document.body.setAttribute('data-theme', theme);

      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('cos-accessibility', JSON.stringify(acc));
        } catch {
          // ignore storage quota/access errors
        }
      }
    });
  }
}
