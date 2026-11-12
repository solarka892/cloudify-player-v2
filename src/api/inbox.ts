import { call } from "@/api/invoke";
import type { Conversation, Message, Notification, Page, PageRequest } from "@/api/types";

// Notifications and messages, read only: SoundCloud closes sending to other
// apps and has no "mark as seen", so nothing here writes.

/** Notifications, newest first. */
export function notifications(page?: PageRequest): Promise<Page<Notification>> {
  return call<Page<Notification>>("notifications", { page: page ?? null });
}

/** The conversations in the inbox. */
export function conversations(page?: PageRequest): Promise<Page<Conversation>> {
  return call<Page<Conversation>>("conversations", { page: page ?? null });
}

/** The messages of the conversation with `userId`, in SoundCloud's order: sort them by `sentAt`. */
export function conversationMessages(userId: number, page?: PageRequest): Promise<Page<Message>> {
  return call<Page<Message>>("conversation_messages", { userId, page: page ?? null });
}

/** How many conversations SoundCloud counts unread; `null` when it does not say. */
export function unreadConversations(): Promise<number | null> {
  return call<number | null>("unread_conversations");
}
