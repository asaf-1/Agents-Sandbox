// The bank's API: notifications.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class NotificationsApi extends ApiClient {
  // Your latest 30 notifications and the unread count.
  listNotifications(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/notifications", options);
  }

  // Mark one of your notifications read.
  markNotificationRead(
    id: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("post", `/api/bank/notifications/${id}/read`, options);
  }

  // Mark all your notifications read.
  markAllNotificationsRead(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/notifications/read-all", options);
  }
}
