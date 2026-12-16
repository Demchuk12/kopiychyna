import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanDeactivateFn } from '@angular/router';
import { Membership, Session } from '@entities/session';

// Every inject() comes before the first await: after it, the injection context is gone.

/** Signed-out visitors go to the login page, and come back here afterwards. */
export const signedIn: CanActivateFn = async (_, state) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.ready;
  return session.user()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnTo: state.url } });
};

export const signedOut: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  await session.ready;
  return session.user() ? router.parseUrl('/') : true;
};

/** The books need a household; without one, the person sets one up first. */
export const withHousehold: CanActivateFn = async () => {
  const membership = inject(Membership);
  const router = inject(Router);
  const state = await membership.whenKnown().catch(() => 'none' as const);
  return state === 'ready' ? true : router.parseUrl('/welcome');
};

export const withoutHousehold: CanActivateFn = async () => {
  const membership = inject(Membership);
  const router = inject(Router);
  const state = await membership.whenKnown().catch(() => 'none' as const);
  return state === 'ready' ? router.parseUrl('/') : true;
};

/** A page with unsaved input asks before it is left. */
export const leaveConfirmed: CanDeactivateFn<{ canLeave(): boolean | Promise<boolean> }> = (page) =>
  page.canLeave();
