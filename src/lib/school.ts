export function schoolInitials(name: string) {
  return name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

/** Plain-language description of an audit log entry. */
export function describeAudit(row: { action: string; table_name: string; new_data: Record<string, unknown> | null; old_data: Record<string, unknown> | null }) {
  const d = (row.new_data ?? row.old_data ?? {}) as Record<string, string>;
  const person = d.first_name ? `${d.first_name} ${d.last_name ?? ""}`.trim() : d.full_name ?? d.name ?? "";
  const verb = row.action === "insert" ? "added" : row.action === "delete" ? "removed" : "updated";
  const thing: Record<string, string> = {
    students: "student",
    school_members: "staff member",
    guardians: "parent",
    classes: "class",
    student_guardians: "parent link",
    pickup_adults: "pickup adult",
    schools: "school settings",
  };
  const t = thing[row.table_name] ?? row.table_name;
  if (row.table_name === "schools") return "School settings updated";
  return `${t[0].toUpperCase()}${t.slice(1)} ${verb}${person ? `: ${person}` : ""}`;
}
