import { differenceInHours } from "date-fns";

export interface QueryKpiRecord {
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  first_contacted_at: string | null;
}

const leadInterestMap: Record<string, number> = {
  fresh: 15,
  contacted: 30,
  qualified: 50,
  demo: 65,
  follow_up: 75,
  negotiation: 90,
  closed_won: 100,
  closed_lost: 0,
};

export const isQueryOverdue = (query: QueryKpiRecord) => {
  if (query.lead_stage === "closed_won" || query.lead_stage === "closed_lost" || query.lifecycle_state === "inactive") {
    return false;
  }

  if (query.first_contacted_at) {
    return false;
  }

  return differenceInHours(new Date(), new Date(query.created_at)) > 24;
};

export const isFreshLeadWarning = (query: QueryKpiRecord) => {
  if (query.lifecycle_state === "inactive" || query.lead_stage !== "fresh") {
    return false;
  }

  if (query.first_contacted_at) {
    return false;
  }

  return differenceInHours(new Date(), new Date(query.created_at)) > 24;
};

export const getLeadInterestPercentage = (leadStage: string) => leadInterestMap[leadStage] ?? 0;

export const getQueryKpis = (queries: QueryKpiRecord[]) => {
  const total = queries.length;
  const active = queries.filter((q) => q.lifecycle_state === "active").length;
  const hold = queries.filter((q) => q.lifecycle_state === "hold").length;
  const inactive = queries.filter((q) => q.lifecycle_state === "inactive").length;
  const overdue = queries.filter(isQueryOverdue).length;
  const converted = queries.filter((q) => q.lead_stage === "closed_won").length;
  const conversionPct = total > 0 ? Math.round((converted / total) * 100) : 0;

  return { total, active, hold, inactive, overdue, converted, conversionPct };
};

export const formatLeadStageLabel = (value: string) => {
  switch (value) {
    case "follow_up":
      return "Follow-up";
    case "closed_won":
      return "Closed won";
    case "closed_lost":
      return "Closed lost";
    default:
      return value.charAt(0).toUpperCase() + value.slice(1);
  }
};
