import { Service, signal, computed } from '@angular/core';

export interface AccessibilityState {
  contrast: string;
  text: string;
}

const ACCESSIBILITY_STORAGE_KEY = 'cos-accessibility';

function loadInitialAccessibility(): AccessibilityState {
  const defaults: AccessibilityState = { contrast: 'default', text: '' };
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return defaults;
  }
  try {
    const raw = localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AccessibilityState> | null;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      contrast: typeof parsed.contrast === 'string' && parsed.contrast ? parsed.contrast : 'default',
      text: typeof parsed.text === 'string' ? parsed.text : ''
    };
  } catch {
    return defaults;
  }
}

@Service()
export class UiStateService {
  showHelp = signal(false);
  showFeedback = signal(false);
  showOnboarding = signal(false);
  showAccessibility = signal(false);
  onboardingContext = signal<'dashboard' | 'topic'>('dashboard');

  accessibility = signal<AccessibilityState>(loadInitialAccessibility());

  accessibilityClasses = computed(() => {
    const acc = this.accessibility();
    const classes: string[] = [];
    if (acc.contrast && acc.contrast !== 'default') classes.push(acc.contrast);
    if (acc.text) classes.push(acc.text);
    return classes.join(' ');
  });

  toggleHelp() {
    this.showHelp.update(v => !v);
  }

  toggleFeedback() {
    this.showFeedback.update(v => !v);
  }

  toggleOnboarding() {
    this.showOnboarding.update(v => !v);
  }

  toggleAccessibility() {
    this.showAccessibility.update(v => !v);
  }
}
