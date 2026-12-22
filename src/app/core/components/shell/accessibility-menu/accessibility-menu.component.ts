import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiStateService } from '../../../services/ui-state.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'cos-accessibility-menu',
  standalone: true,
  imports: [TranslatePipe],
  template: `
    @if (uiState.showAccessibility()) {
      <div class="feedback_overlay_root">
        <div class="dialog_wrap">
          <div class="dialog">
            <div class="dialog_header">
              <div class="header_text">
                <h1 class="title">{{ 'COMPONENTS.ACCESSIBILITY.MODAL_HEADING' | translate }}</h1>
                <div class="dialog_close">
                  <button type="button" class="btn_dialog_close" (click)="uiState.showAccessibility.set(false)" [attr.aria-label]="'BTN_CLOSE' | translate">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z" fill="currentColor"/>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <div class="dialog_content">
              <div class="accessibility_options_wrap">
                <h2 class="small_heading">{{ 'COMPONENTS.ACCESSIBILITY.HEADING_CONTRAST' | translate }}</h2>

                <div class="radio_wrap" [class.selected]="uiState.accessibility().contrast === 'default'" (click)="setContrast('default')" (keydown.enter)="setContrast('default')" role="button" tabindex="0">
                  <div class="radio_text_wrap">
                    <div class="radio_lable_wrap">
                      <label class="radio_box">
                        <input type="radio" [checked]="uiState.accessibility().contrast === 'default'" name="contrast" value="default" tabindex="-1">
                        <span class="radio"></span>
                        <div class="radio_lable">{{ 'COMPONENTS.ACCESSIBILITY.OPT_CONTRAST_DEFAULT' | translate }}</div>
                      </label>
                    </div>
                  </div>
                  <div class="radio_icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="3" width="9" height="9" fill="#5C9CD0" />
                      <rect x="3" y="12" width="9" height="9" fill="#E9D519" />
                      <rect x="12" y="3" width="9" height="9" fill="#DA7AB1" />
                      <rect x="12" y="12" width="9" height="9" fill="#5AB467" />
                      <rect x="0.5" y="0.5" width="23" height="23" rx="2.5" stroke="currentColor" />
                    </svg>
                  </div>
                </div>
                
                <div class="radio_wrap" [class.selected]="uiState.accessibility().contrast === 'high_contrast'" (click)="setContrast('high_contrast')" (keydown.enter)="setContrast('high_contrast')" role="button" tabindex="0">
                  <div class="radio_text_wrap">
                    <div class="radio_lable_wrap">
                      <label class="radio_box">
                        <input type="radio" [checked]="uiState.accessibility().contrast === 'high_contrast'" name="contrast" value="high_contrast" tabindex="-1">
                        <span class="radio"></span>
                        <div class="radio_lable">{{ 'COMPONENTS.ACCESSIBILITY.OPT_CONTRAST_HIGH' | translate }}</div>
                      </label>
                    </div>
                  </div>
                  <div class="radio_icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect x="3" y="3" width="9" height="18" fill="#2C3B47" />
                      <rect x="12" y="3" width="9" height="18" fill="#FFF500" />
                      <rect x="0.5" y="0.5" width="23" height="23" rx="2.5" stroke="currentColor" />
                    </svg>
                  </div>
                </div>

                <h2 class="small_heading">{{ 'COMPONENTS.ACCESSIBILITY.HEADING_TEXT_SIZE' | translate }}</h2>

                <div class="radio_wrap" [class.selected]="uiState.accessibility().text === ''" (click)="setTextSize('')" (keydown.enter)="setTextSize('')" role="button" tabindex="0">
                  <div class="radio_text_wrap">
                    <div class="radio_lable_wrap">
                      <label class="radio_box">
                        <input type="radio" [checked]="uiState.accessibility().text === ''" name="textSize" value="" tabindex="-1">
                        <span class="radio"></span>
                        <div class="radio_lable">{{ 'COMPONENTS.ACCESSIBILITY.OPT_TEXT_SIZE_DEFAULT' | translate }}</div>
                      </label>
                    </div>
                  </div>
                  <div class="radio_icon">
                    <div class="icon_text_size text_default">A</div>
                  </div>
                </div>

                <div class="radio_wrap" [class.selected]="uiState.accessibility().text === 'large'" (click)="setTextSize('large')" (keydown.enter)="setTextSize('large')" role="button" tabindex="0">
                  <div class="radio_text_wrap">
                    <div class="radio_lable_wrap">
                      <label class="radio_box">
                        <input type="radio" [checked]="uiState.accessibility().text === 'large'" name="textSize" value="large" tabindex="-1">
                        <span class="radio"></span>
                        <div class="radio_lable">{{ 'COMPONENTS.ACCESSIBILITY.OPT_TEXT_SIZE_LARGE' | translate }}</div>
                      </label>
                    </div>
                  </div>
                  <div class="radio_icon">
                    <div class="icon_text_size large">A</div>
                  </div>
                </div>

                <div class="radio_wrap" [class.selected]="uiState.accessibility().text === 'extra_large'" (click)="setTextSize('extra_large')" (keydown.enter)="setTextSize('extra_large')" role="button" tabindex="0">
                  <div class="radio_text_wrap">
                    <div class="radio_lable_wrap">
                      <label class="radio_box">
                        <input type="radio" [checked]="uiState.accessibility().text === 'extra_large'" name="textSize" value="extra_large" tabindex="-1">
                        <span class="radio"></span>
                        <div class="radio_lable">{{ 'COMPONENTS.ACCESSIBILITY.OPT_TEXT_SIZE_EXTRA_LARGE' | translate }}</div>
                      </label>
                    </div>
                  </div>
                  <div class="radio_icon">
                    <div class="icon_text_size extra_large">A</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="dialog_info_wrap">
              <div class="dialog_info">
                <h3 class="bold">{{ 'COMPONENTS.ACCESSIBILITY.HEADING_HAVING_ISSUES' | translate }}</h3>
                <div class="row">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M15 12V14L19 11.5L15 9V11H6V12H15Z" fill="currentColor" />
                  </svg>
                  <a href="https://citizenos.com/contact/" target="_blank" rel="noopener noreferrer">{{ 'COMPONENTS.ACCESSIBILITY.CONTACT_US' | translate }}</a>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id="close_lightbox" (click)="uiState.showAccessibility.set(false)" (keydown.enter)="uiState.showAccessibility.set(false)" role="button" tabindex="0" [attr.aria-label]="'BTN_CLOSE' | translate"></div>
      </div>
    }
  `,
  styles: [`
    @use "mixins";

    .feedback_overlay_root {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(44, 59, 71, 0.8);
    }

    .dialog_wrap {
      z-index: 10000;
      position: relative;
    }

    .dialog {
      background: var(--color-surfaces);
      color: var(--color-text);
      width: 560px;
      max-width: calc(100vw - 24px);
      max-height: calc(100dvh - 32px);
      overflow-y: auto;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
    }

    .dialog_header {
      padding: 16px 24px;
      background: var(--color-dialog);
      border-bottom: 1px solid var(--color-border);
    }

    .header_text {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .title {
      font-size: 18px;
      font-weight: 600;
      margin: 0;
      color: var(--color-text);
    }

    .btn_dialog_close {
      background: none;
      border: none;
      cursor: pointer;
      padding: 4px;
      color: var(--color-text);
    }

    .accessibility_options_wrap {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;

      h4 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
      }
    }

    .radio_wrap {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px;
      border: 1px solid var(--color-border);
      border-radius: 8px;
      cursor: pointer;
      color: var(--color-text);

      &:hover {
        background: var(--color-surface-contrast);
      }

      &.selected {
        border: 2px solid var(--color-border-active);
      }
    }

    .radio_box {
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
      padding-left: 35px;
      height: auto;
      min-height: 24px;
    }

    .radio_lable {
      font-size: 14px;
    }

    .icon_text_size {
      font-weight: 600;
      &.text_default { font-size: 14px; }
      &.large { font-size: 18px; }
      &.extra_large { font-size: 24px; }
    }

    .dialog_info_wrap {
      padding: 20px 24px 28px;
      background: var(--color-surface-contrast);
      border-top: 1px solid var(--color-border);
    }

    .dialog_info {
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-size: 14px;
      color: var(--color-text);

      .row {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--color-text);
        a {
          color: var(--color-link);
          text-decoration: none;
          &:hover { text-decoration: underline; }
        }
      }
    }

    #close_lightbox {
      position: absolute;
      inset: 0;
      z-index: 9999;
    }
    
    .bold {
      font-weight: 600;
    }
  `]
})
export class AccessibilityMenuComponent {
  public uiState = inject(UiStateService);

  setContrast(contrast: string) {
    const acc = this.uiState.accessibility();
    this.uiState.accessibility.set({ ...acc, contrast });
  }

  setTextSize(size: string) {
    const acc = this.uiState.accessibility();
    this.uiState.accessibility.set({ ...acc, text: size });
  }
}
