// The app's calls for support: the customer's tickets, opening one, one
// ticket with its messages, replying, and marking it solved. The same
// addresses the website uses (web/src/bankApi.ts).

// The shared call helper.
import { request } from "./api";

// A ticket, and where it stands.
export type TicketStatus = "open" | "answered" | "solved";
export interface SupportTicket {
  id: string;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
}

// One message in a ticket, from the customer or from staff.
export interface TicketMessage {
  id: string;
  body: string;
  authorName: string;
  fromStaff: boolean;
  createdAt: string;
}

// The customer's tickets.
export function listTickets(): Promise<{ tickets: SupportTicket[] }> {
  return request("/api/bank/support");
}

// Open a ticket.
export function openTicket(input: {
  subject: string;
  body: string;
}): Promise<{ ticket: SupportTicket }> {
  return request("/api/bank/support", "POST", input);
}

// One ticket and its messages.
export function getTicket(
  id: string,
): Promise<{ ticket: SupportTicket; messages: TicketMessage[] }> {
  return request(`/api/bank/support/${encodeURIComponent(id)}`);
}

// Reply to a ticket.
export function replyToTicket(
  id: string,
  body: string,
): Promise<{ ticket: SupportTicket; messages: TicketMessage[] }> {
  return request(
    `/api/bank/support/${encodeURIComponent(id)}/messages`,
    "POST",
    { body },
  );
}

// Mark a ticket solved.
export function solveTicket(id: string): Promise<{ ticket: SupportTicket }> {
  return request(`/api/bank/support/${encodeURIComponent(id)}`, "PATCH", {
    status: "solved",
  });
}
