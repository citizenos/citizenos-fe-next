import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { of } from 'rxjs';
import { NavComponent } from './nav.component';
import { UserStore } from '../../../state/user.store';
import { DialogService } from '../../../../shared/dialog';
import { ActivityService } from '../../../services/activity.service';

@Component({ template: '', standalone: true })
class EmptyComponent {}

describe('NavComponent', () => {
  let fixture: ComponentFixture<NavComponent>;
  let component: NavComponent;
  let userStoreMock: {
    isAuthenticated: ReturnType<typeof signal<boolean>>;
    user: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let dialogServiceMock: unknown;

  beforeEach(async () => {
    userStoreMock = {
      isAuthenticated: signal(false),
      user: vi.fn().mockReturnValue(null),
      logout: vi.fn().mockResolvedValue(undefined)
    };
    dialogServiceMock = {
      open: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [NavComponent],
      providers: [
        provideTranslateService(),
        provideRouter([{ path: '**', component: EmptyComponent }]),
        { provide: UserStore, useValue: userStoreMock },
        { provide: DialogService, useValue: dialogServiceMock },
        { provide: ActivityService, useValue: { unreadCount$: vi.fn().mockReturnValue(of(0)) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NavComponent);
    component = fixture.componentInstance;
    const translateService = TestBed.inject(TranslateService);
    translateService.use('en');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle navigation', () => {
    expect(component.showNav()).toBe(false);
    component.toggleNav();
    expect(component.showNav()).toBe(true);
    component.toggleNav();
    expect(component.showNav()).toBe(false);
  });

  it('should toggle create menu', () => {
    expect(component.showCreateMenu()).toBe(false);
    component.toggleCreateMenu();
    expect(component.showCreateMenu()).toBe(true);
  });

  it('closeCreateMenu() should set showCreateMenu to false', () => {
    component.showCreateMenu.set(true);
    component.closeCreateMenu();
    expect(component.showCreateMenu()).toBe(false);
  });

  it('closeNav() should reset showNav and showCreateMenu to false', () => {
    component.showNav.set(true);
    component.showCreateMenu.set(true);
    component.closeNav();
    expect(component.showNav()).toBe(false);
    expect(component.showCreateMenu()).toBe(false);
  });

  it('toggleNav() should close showCreateMenu when toggling nav off', () => {
    component.showNav.set(true);
    component.showCreateMenu.set(true);
    component.toggleNav();
    expect(component.showNav()).toBe(false);
    expect(component.showCreateMenu()).toBe(false);
  });

  it('toggleNav() should close globalSearch when opening nav', () => {
    component.showNav.set(false);
    component.globalSearch.showSearch.set(true);
    component.toggleNav();
    expect(component.showNav()).toBe(true);
    expect(component.globalSearch.showSearch()).toBe(false);
  });

  it('toggleGlobalSearch() should open search and close nav/create menu automatically', () => {
    component.showNav.set(true);
    component.showCreateMenu.set(true);
    component.globalSearch.showSearch.set(false);

    component.toggleGlobalSearch();

    expect(component.globalSearch.showSearch()).toBe(true);
    expect(component.showNav()).toBe(false);
    expect(component.showCreateMenu()).toBe(false);
  });

  it('should render mobile top-bar search button and only Login/Register in sidebar when logged out', () => {
    userStoreMock.isAuthenticated.set(false);
    fixture.detectChanges();

    const mobileSearchBtn = fixture.nativeElement.querySelector('.nav_mobile_actions .mobile_search_btn');
    const sidebarSearchBtn = fixture.nativeElement.querySelector('.nav_create_wrap .search_btn');
    const sidebarButtons = fixture.nativeElement.querySelectorAll('.nav_create_wrap button');
    expect(mobileSearchBtn).not.toBeNull();
    expect(sidebarSearchBtn).toBeNull();
    expect(sidebarButtons.length).toBe(2);
  });

  it('logout() should call userStore.logout and close nav', async () => {
    component.showNav.set(true);
    await component.logout();
    expect((userStoreMock as { logout: () => void }).logout).toHaveBeenCalled();
    expect(component.showNav()).toBe(false);
  });

  it('logout() should not call userStore.logout when navigation is cancelled by guard (#111)', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/en/topics/edit/123');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(false);
    component.showNav.set(true);

    await component.logout();

    expect(navSpy).toHaveBeenCalledWith(['/', 'en']);
    expect(userStoreMock.logout).not.toHaveBeenCalled();
    expect(component.showNav()).toBe(true);
  });

  it('logout() should still logout when already on home page (#111)', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/en');
    const navSpy = vi.spyOn(router, 'navigate');
    component.showNav.set(true);

    await component.logout();

    expect(navSpy).not.toHaveBeenCalled();
    expect(userStoreMock.logout).toHaveBeenCalled();
    expect(component.showNav()).toBe(false);
  });

  it('doShowLogin() should close nav and navigate to account login view', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate');
    component.showNav.set(true);
    component.doShowLogin();
    expect(component.showNav()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/', 'en', 'account', 'login'], { queryParams: { redirectSuccess: '/' } });
  });

  it('doShowRegister() should close nav and navigate to account signup view', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate');
    component.showNav.set(true);
    component.doShowRegister();
    expect(component.showNav()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/', 'en', 'account', 'signup'], { queryParams: { redirectSuccess: '/' } });
  });

  it('should toggle profile dropdown', () => {
    expect(component.showProfileDropdown()).toBe(false);
    component.toggleProfileDropdown();
    expect(component.showProfileDropdown()).toBe(true);
    component.toggleProfileDropdown();
    expect(component.showProfileDropdown()).toBe(false);
  });

  it('closeNav() should also reset showProfileDropdown to false', () => {
    component.showProfileDropdown.set(true);
    component.closeNav();
    expect(component.showProfileDropdown()).toBe(false);
  });

  it('Escape key should close nav, create menu, and profile dropdown', () => {
    component.showNav.set(true);
    component.showCreateMenu.set(true);
    component.showProfileDropdown.set(true);
    component.onEscape();
    expect(component.showNav()).toBe(false);
    expect(component.showCreateMenu()).toBe(false);
    expect(component.showProfileDropdown()).toBe(false);
  });

  it('should provide accessible aria-label on logo links and include currentLanguageLabel in language button aria-label', () => {
    const el = fixture.nativeElement as HTMLElement;
    const logoLinks = el.querySelectorAll('.logo_wrap a');
    expect(logoLinks.length).toBe(2);
    logoLinks.forEach((link) => {
      expect(link.getAttribute('aria-label')).toBe('Citizen OS');
    });

    const langBtn = Array.from(el.querySelectorAll('button.nav_item')).find((btn) =>
      btn.textContent?.includes(component.currentLanguageLabel)
    );
    expect(langBtn).toBeTruthy();
    expect(langBtn?.getAttribute('aria-label')).toContain(component.currentLanguageLabel);
  });

  describe('mobile create menu & sidebar drawer behavior (authenticated)', () => {
    beforeEach(() => {
      userStoreMock.isAuthenticated.set(true);
    });

    it('opens bottom create menu with overlay outside #mobile_nav_wrap when #mobile_create is clicked and toggles closed on second click', async () => {
      component.showNav.set(false);
      component.showCreateMenu.set(false);
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const mobileCreateBtn = el.querySelector<HTMLButtonElement>('#mobile_create');
      expect(mobileCreateBtn).not.toBeNull();

      mobileCreateBtn?.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.showCreateMenu()).toBe(true);
      const mobileNavWrap = el.querySelector('#mobile_nav_wrap');
      expect(mobileNavWrap?.classList.contains('create_menu_open')).toBe(true);
      expect(el.querySelector('#mobile_nav_wrap .mobile_create_overlay')).toBeNull();
      expect(el.querySelector('#mobile_nav_wrap .mobile_create_menu')).toBeNull();
      expect(el.querySelector('.mobile_create_overlay')).not.toBeNull();
      expect(el.querySelector('.mobile_create_menu')).not.toBeNull();

      mobileCreateBtn?.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.showCreateMenu()).toBe(false);
      expect(mobileNavWrap?.classList.contains('create_menu_open')).toBe(false);
      expect(el.querySelector('.mobile_create_menu')).toBeNull();
    });

    it('closes nav drawer & profile dropdown and opens bottom-footer create menu when #create_button is clicked while showNav is true', async () => {
      component.showNav.set(true);
      component.showProfileDropdown.set(true);
      component.showCreateMenu.set(false);
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const createBtn = el.querySelector<HTMLButtonElement>('#create_button');
      expect(createBtn).not.toBeNull();

      createBtn?.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.showNav()).toBe(false);
      expect(component.showProfileDropdown()).toBe(false);
      expect(component.showCreateMenu()).toBe(true);
      expect(el.querySelector('#mobile_nav_wrap')?.classList.contains('create_menu_open')).toBe(true);
      expect(el.querySelector('.mobile_create_overlay')).not.toBeNull();
      expect(el.querySelector('.mobile_create_menu')).not.toBeNull();
    });

    it('closes create menu when .mobile_create_overlay is clicked', async () => {
      component.showNav.set(false);
      component.showCreateMenu.set(true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const overlay = el.querySelector<HTMLElement>('.mobile_create_overlay');
      expect(overlay).not.toBeNull();

      overlay?.click();
      fixture.detectChanges();
      expect(component.showCreateMenu()).toBe(false);
    });

    it('keeps create menu open when clicking inside .mobile_create_menu and closes on outside document click', async () => {
      component.showNav.set(false);
      component.showCreateMenu.set(true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const heading = el.querySelector<HTMLElement>('.mobile_create_menu .create_menu_heading');
      expect(heading).not.toBeNull();

      heading?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(component.showCreateMenu()).toBe(true);

      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
      expect(component.showCreateMenu()).toBe(false);
    });

    it('closes menu when clicking a .create_menu_item inside .mobile_create_menu', async () => {
      component.showNav.set(false);
      component.showCreateMenu.set(true);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const item = el.querySelector<HTMLAnchorElement>('.mobile_create_menu .create_menu_item');
      expect(item).not.toBeNull();

      item?.click();
      fixture.detectChanges();
      expect(component.showNav()).toBe(false);
      expect(component.showCreateMenu()).toBe(false);
    });

    it('closes showCreateMenu when toggleNav() is called while create menu is open', () => {
      component.showNav.set(false);
      component.showCreateMenu.set(true);

      component.toggleNav();
      expect(component.showNav()).toBe(true);
      expect(component.showCreateMenu()).toBe(false);
    });
  });
});
