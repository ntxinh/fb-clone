import { readable } from "svelte/store";
import { pb } from "$lib/pocketbase.js";

/**
 * Reactive current-user store. Emits the authenticated user record (or null)
 * and stays in sync with pb.authStore across login/logout/token refresh.
 */
export const currentUser = readable(pb.authStore.record, (set) => {
  set(pb.authStore.record);
  const unsubscribe = pb.authStore.onChange((_token, record) => {
    set(record);
  });
  return unsubscribe;
});

export function logout() {
  pb.authStore.clear();
}
