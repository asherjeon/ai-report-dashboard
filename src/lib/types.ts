export type SourceRow = {
  rowNumber: number;
  date: string;
  content: string;
  additionalContent: string;
};

export type DetailRow = {
  sourceRow: number;
  category: string;
  time: string;
  flightRoute: string;
  details: string;
  action: string;
  status: string;
};

export type DashboardResult = {
  reportTime: string;
  totalCount: number;
  statusCounts: { label: string; count: number }[];
  keyIssues: string[];
  rows: DetailRow[];
};
