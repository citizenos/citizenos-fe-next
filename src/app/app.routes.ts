import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, Routes, UrlSegment } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { ShellComponent } from './core/components/shell/shell.component';
import { languageResolver, SUPPORTED_LANGUAGES } from './core/resolvers/language.resolver';
import { authGuard } from './core/guards/auth.guard';
import { UserStore } from './core/state/user.store';
import { ConfigStore } from './core/state/config.store';

const resolvePreferredLanguage = (): string => {
  const translate = inject(TranslateService);
  const configStore = inject(ConfigStore);
  const userStore = inject(UserStore);

  const candidates = [
    translate.currentLang(),
    configStore.language(),
    userStore.user()?.language,
  ];
  for (const lang of candidates) {
    if (typeof lang === 'string' && SUPPORTED_LANGUAGES.includes(lang)) {
      return lang;
    }
  }
  return 'en';
};

const guestHomeGuard = (route: ActivatedRouteSnapshot) => {
  const userStore = inject(UserStore);
  const router = inject(Router);
  if (userStore.isAuthenticated()) {
    const lang = route.parent?.paramMap.get('lang') || 'en';
    return router.createUrlTree(['/', lang, 'dashboard']);
  }
  return true;
};


export const routes: Routes = [
  // The root path redirects to preferred language home
  { path: '', redirectTo: () => `/${resolvePreferredLanguage()}`, pathMatch: 'full' },
  
  // Legacy paths redirect to /:lang/:path
  {
    matcher: (segments: UrlSegment[]) => {
      const knownFeatures = ['topics', 'groups', 'dashboard', 'my', 'public', 'account'];
      if (segments.length > 0 && knownFeatures.includes(segments[0].path)) {
        return { consumed: segments }; // Consume everything so the redirect gets the full path
      }
      return null;
    },
    redirectTo: (pos) => {
      const router = inject(Router);
      const lang = resolvePreferredLanguage();
      const pathSegments = [lang, ...(Array.isArray(pos.url) ? pos.url.map(s => s.path) : [pos.url])];
      return router.createUrlTree(pathSegments, {
        queryParams: pos.queryParams,
        fragment: pos.fragment ?? undefined
      });
    }
  },
  
  // The main layout wrapping all localized routes
  {
    path: ':lang',
    resolve: { language: languageResolver },
    children: [
      // Account routes - these skip the main Shell layout
      // Main Application Shell
      {
        path: '',
        component: ShellComponent,
        children: [
          { path: '', canActivate: [guestHomeGuard], loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent) },
          { path: 'dashboard', canActivate: [authGuard], loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
          {
            path: 'my',
            canActivate: [authGuard],
            children: [
              { path: 'topics', loadComponent: () => import('./features/topics/my-topics/my-topics.component').then(m => m.MyTopicsComponent) },
              { path: 'groups/create', loadComponent: () => import('./features/groups/group-create/group-create.component').then(m => m.GroupCreateComponent) },
              { path: 'groups', loadComponent: () => import('./features/groups/my-groups/my-groups.component').then(m => m.MyGroupsComponent) },
            ]
          },
          {
            path: 'public',
            children: [
              { path: 'topics', loadComponent: () => import('./features/topics/public-topics/public-topics.component').then(m => m.PublicTopicsComponent) },
              { path: 'groups', loadComponent: () => import('./features/groups/public-groups/public-groups.component').then(m => m.PublicGroupsComponent) },
            ]
          },
          { path: 'account', pathMatch: 'full', canActivate: [authGuard], loadComponent: () => import('./features/account/profile/profile.component').then(m => m.ProfileComponent) },

          // Topics
          {
            path: 'topics',
            loadChildren: () => import('./features/topics/topics.routes').then(m => m.TOPICS_ROUTES)
          },

          // Groups
          {
            path: 'groups/join/:token',
            loadComponent: () => import('./features/groups/group-join/group-join.component').then(m => m.GroupJoinComponent)
          },
          {
            path: 'groups/:groupId/join',
            loadComponent: () => import('./features/groups/group-join/group-join.component').then(m => m.GroupJoinComponent)
          },
          {
            path: 'groups/:groupId/invites/users/:inviteId',
            loadComponent: () => import('./features/groups/group-invitation/group-invitation.component').then(m => m.GroupInvitationComponent)
          },
          {
            path: 'groups/:groupId/requests/topics/:requestId',
            children: [
              { path: '', loadComponent: () => import('./features/groups/group-request-topics-handler/group-request-topics-handler.component').then(m => m.GroupRequestTopicsHandlerComponent) },
              { path: 'accept', loadComponent: () => import('./features/groups/group-request-topics-handler/group-request-topics-handler.component').then(m => m.GroupRequestTopicsHandlerComponent) },
              { path: 'reject', loadComponent: () => import('./features/groups/group-request-topics-handler/group-request-topics-handler.component').then(m => m.GroupRequestTopicsHandlerComponent) },
            ]
          },
          {
            path: 'groups/:groupId',
            loadComponent: () => import('./features/groups/group-detail/group-detail.component').then(m => m.GroupDetailComponent)
          },

          // Error pages
          { path: '401', loadComponent: () => import('./core/components/page-unauthorized/page-unauthorized.component').then(m => m.PageUnauthorizedComponent) },
          { path: '403', loadComponent: () => import('./core/components/page-unauthorized/page-unauthorized.component').then(m => m.PageUnauthorizedComponent) },
          { path: '404', loadComponent: () => import('./core/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent) },
          { path: 'error/401', redirectTo: '401' },
          { path: 'error/403', redirectTo: '403' },
          { path: 'error/404', redirectTo: '404' }
        ]
      },

      // Account routes (login, signup) - these skip the main Shell layout
      { 
        path: 'account', 
        loadChildren: () => import('./features/account/account.routes').then(m => m.ACCOUNT_ROUTES) 
      },
      {
        path: '**',
        component: ShellComponent,
        children: [
          { path: '', loadComponent: () => import('./core/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent) }
        ]
      }
    ]
  },
  
  // Fallback routes outside localized context
  { path: '401', redirectTo: '/en/401' },
  { path: '403', redirectTo: '/en/403' },
  { path: '404', redirectTo: '/en/404' },
  { path: '**', redirectTo: '/en/404' }
];
