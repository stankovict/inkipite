import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { lockInterceptor } from './lock/lock.interceptor';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { PreloadAllModules, provideRouter, withPreloading } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withFetch(), withInterceptors([lockInterceptor])),
    provideBrowserGlobalErrorListeners(),
    // the desk shows first; the book pages load right after, so opening a book never waits
    provideRouter(routes, withPreloading(PreloadAllModules))
  ]
};
