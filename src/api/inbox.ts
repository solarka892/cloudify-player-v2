import { call } from "@/api/invoke";
import type { Notification, Page, PageRequest } from "@/api/types";

// Notifications, read only: SoundCloud has no "mark as seen", so nothing here
// writes.

/** Notifications, newest first. */
export function notifications(page?: PageRequest): Promise<Page<Notification>> {
  return call<Page<Notification>>("notifications", { page: page ?? null });
}
