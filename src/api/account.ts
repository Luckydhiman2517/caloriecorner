import { request } from './client';
import type {
  AccountView,
  Address,
  AddressPatch,
  NewAddress,
  PhoneProof,
  ProfilePatch,
  Targets,
} from './types';

/** Account endpoints (docs/frontend-tracker.md §4.4, §4.5, §4.8). */

/** GET /users/me — profile, targets and where onboarding stands. */
export const getMe = (opts: { silent?: boolean } = {}) =>
  request<AccountView>('GET', '/users/me', { auth: true, ...opts });

/** PATCH /users/me — send only changed fields; returns the new view. */
export const updateProfile = (patch: ProfilePatch) =>
  request<AccountView>('PATCH', '/users/me', { body: patch, auth: true });

/** POST /users/me/addresses — onboarding step 1; the first one is the default. */
export const createAddress = (address: NewAddress) =>
  request<{ address: Address }>('POST', '/users/me/addresses', {
    body: address,
    auth: true,
  });

/** GET /users/me/addresses — default first. */
export const listAddresses = (opts: { silent?: boolean } = {}) =>
  request<{ addresses: Address[] }>('GET', '/users/me/addresses', {
    auth: true,
    ...opts,
  });

/** PATCH /users/me/addresses/:id — send only the changed fields. */
export const updateAddress = (id: string, patch: AddressPatch) =>
  request<{ address: Address }>(
    'PATCH',
    `/users/me/addresses/${encodeURIComponent(id)}`,
    { body: patch, auth: true },
  );

/** PATCH /users/me/addresses/:id { isDefault: true } — deliver here. */
export const setDefaultAddress = (id: string) =>
  updateAddress(id, { isDefault: true });

/**
 * DELETE /users/me/addresses/:id — returns the addresses left; if the
 * default went, the newest remaining one is the default now.
 */
export const deleteAddress = (id: string) =>
  request<{ deleted: true; addresses: Address[] }>(
    'DELETE',
    `/users/me/addresses/${encodeURIComponent(id)}`,
    { auth: true },
  );

/**
 * POST /users/me/targets/preview — the targets a draft would give, merged
 * over the saved profile. Nothing is stored ("Updates as you type").
 */
export const previewTargets = (
  draft: Omit<ProfilePatch, 'name' | 'onboardingCompleted'>,
) =>
  request<{
    targets: Targets;
    completion: AccountView['completion'];
    summary: AccountView['summary'];
  }>('POST', '/users/me/targets/preview', {
    body: draft,
    auth: true,
    silent: true, // runs while the user types: never cover the screen
  });

/**
 * PUT /users/me/phone — move the account to a new number, with a proof for
 * the NEW number. Other devices are signed out; this one stays.
 */
export const changePhone = (credentials: PhoneProof) =>
  request<AccountView & { revokedSessions: number }>('PUT', '/users/me/phone', {
    body: { credentials },
    auth: true,
  });
