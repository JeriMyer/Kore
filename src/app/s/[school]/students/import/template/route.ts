import { ROSTER_TEMPLATE } from "@/lib/roster";

export function GET() {
  return new Response(ROSTER_TEMPLATE, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="student-roster-template.csv"',
    },
  });
}
