import { linkedSignal, Resource, ResourceStatus, Signal } from '@angular/core';

/** A response together with the time it arrived. */
export interface Loaded<T> {
  data: T;
  /** Epoch milliseconds. */
  loadedAt: number;
}

export interface LoadState<T> {
  /** The last response that arrived, also after a later reload failed. */
  loaded: Loaded<T> | null;
  /** Whether the last finished load failed. Stays true until a load succeeds. */
  failed: boolean;
}

/** Call this in the `parse` function of a resource, so the time is exact. */
export function toLoaded<T>(data: T): Loaded<T> {
  return { data, loadedAt: Date.now() };
}

/**
 * A resource drops its value when a reload fails. This keeps the last one.
 * Only for a fixed request: with a new query it would show the old result.
 */
export function keepLastLoaded<T>(resource: Resource<Loaded<T> | undefined>): Signal<LoadState<T>> {
  return linkedSignal<ResourceStatus, LoadState<T>>({
    source: resource.status,
    computation: (status, previous) => ({
      loaded: (resource.hasValue() ? resource.value() : previous?.value.loaded) ?? null,
      failed: status === 'error' || (resource.isLoading() && (previous?.value.failed ?? false)),
    }),
  }).asReadonly();
}
