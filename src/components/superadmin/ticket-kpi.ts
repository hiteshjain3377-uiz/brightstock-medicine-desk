import { differenceInHours } from "date-fns";

export interface TicketKpiRecord {
  status: string;
  created_at: string;
}

export const isTicketOverdue = (ticket: TicketKpiRecord) => {
  if (ticket.status === "resolved" || ticket.status === "closed") return false;
  return differenceInHours(new Date(), new Date(ticket.created_at)) > 24;
};

export const getTicketKpis = (tickets: TicketKpiRecord[]) => {
  const total = tickets.length;
  const open = tickets.filter((t) => t.status === "open").length;
  const inProgress = tickets.filter((t) => t.status === "in_progress").length;
  const resolved = tickets.filter((t) => t.status === "resolved" || t.status === "closed").length;
  const overdue = tickets.filter(isTicketOverdue).length;
  const delayedPct = total > 0 ? Math.round((overdue / total) * 100) : 0;

  return { total, open, inProgress, resolved, overdue, delayedPct };
};
