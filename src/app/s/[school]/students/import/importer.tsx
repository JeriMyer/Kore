"use client";
import { useMemo, useState, useTransition } from "react";
import Papa from "papaparse";
import Link from "next/link";
import { parseRoster, type ParsedRow } from "@/lib/roster";
import { importStudents, type ImportResult } from "../actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Pill, TableWrap, td, th } from "@/components/ui/surface";
import { Select } from "@/components/ui/form";
import { formatPhone } from "@/lib/phone";

type Section = { id: string; name: string };

export function Importer({ slug, base, existingClasses, sections }: { slug: string; base: string; existingClasses: string[]; sections: Section[] }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedRow[] | null>(null);
  const [mapped, setMapped] = useState<string[]>([]);
  const [readError, setReadError] = useState("");
  const [createClasses, setCreateClasses] = useState(true);
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const known = useMemo(() => new Set(existingClasses.map((c) => c.toLowerCase().replace(/\s+/g, " ").trim())), [existingClasses]);
  const good = rows?.filter((r) => r.errors.length === 0) ?? [];
  const bad = rows?.filter((r) => r.errors.length > 0) ?? [];
  const newClasses = [...new Set(good.map((r) => r.class_name.trim()).filter((c) => !known.has(c.toLowerCase().replace(/\s+/g, " "))))];

  function onFile(file: File | undefined) {
    setResult(null);
    setReadError("");
    if (!file) return;
    setFileName(file.name);
    if (!/\.csv$/i.test(file.name)) {
      setRows(null);
      setReadError("Save the spreadsheet as CSV first: in Excel, choose File › Save As › CSV. Then choose that file here.");
      return;
    }
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        const headers = res.meta.fields ?? [];
        const { rows, mapping } = parseRoster(res.data, headers);
        if (!mapping.class_name || (!mapping.first_name && !mapping.full_name)) {
          setRows(null);
          setReadError("We couldn’t find name and class columns. Use the template, or name your columns “First name”, “Surname” and “Class”.");
          return;
        }
        setMapped(Object.values(mapping) as string[]);
        setRows(rows);
      },
      error: () => setReadError("That file couldn’t be read. Check it opens in Excel, then try again."),
    });
  }

  function submit() {
    start(async () => {
      const r = await importStudents(
        slug,
        good.map((r) => ({
          first_name: r.first_name, last_name: r.last_name, class_name: r.class_name, admission_no: r.admission_no,
          gender: r.gender, date_of_birth: r.date_of_birth, parent_name: r.parent_name, parent_phone: r.parent_phone, relationship: r.relationship,
        })),
        { createMissingClasses: createClasses, sectionId: sectionId || null },
      );
      setResult(r);
    });
  }

  if (result?.ok) {
    return (
      <Card className="p-6">
        <h2 className="text-lg font-bold">{result.created} students imported</h2>
        <p className="mt-1 text-sm text-mute">
          {result.parents ? `${result.parents} parents added. ` : ""}
          {result.classesCreated ? `${result.classesCreated} new classes created. ` : ""}
          Parents can now sign in with their phone numbers.
        </p>
        <div className="mt-5 flex gap-2">
          <ButtonLink href={`${base}/students`} variant="primary">View students</ButtonLink>
          <Button variant="ghost" onClick={() => { setRows(null); setResult(null); setFileName(""); }}>Import another file</Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5">
        <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-body">
          <li>Put one student per row, with their class. Parent name and phone are optional but recommended.</li>
          <li>Save the sheet as CSV (Excel: File › Save As › CSV).</li>
          <li>Choose the file below. You’ll see every row checked before anything is saved.</li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-ink px-4 text-sm font-semibold text-white">
            Choose CSV file
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <span className="text-sm text-mute">{fileName || "No file chosen"}</span>
          <Link href={`${base}/students/import/template`} className="ml-auto text-sm font-semibold text-brand-ink" prefetch={false}>Download the template</Link>
        </div>
        {readError && <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{readError}</p>}
      </Card>

      {rows && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Pill tone="ok">{good.length} ready</Pill>
            {bad.length > 0 && <Pill tone="danger">{bad.length} need fixing</Pill>}
            <span className="text-mute">Columns used: {mapped.join(", ")}</span>
          </div>

          {newClasses.length > 0 && (
            <Card className="p-4">
              <p className="text-sm font-semibold text-ink">{newClasses.length} class{newClasses.length === 1 ? "" : "es"} in this file don’t exist yet: {newClasses.join(", ")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={createClasses} onChange={(e) => setCreateClasses(e.target.checked)} className="size-4 accent-[var(--brand)]" />
                  Create them in
                </label>
                <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="w-auto" aria-label="Section for new classes" disabled={!createClasses}>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
            </Card>
          )}

          <TableWrap className="max-h-[480px]">
            <table className="w-full border-collapse">
              <thead className="sticky top-0">
                <tr>
                  <th className={th}>Row</th><th className={th}>Student</th><th className={th}>Class</th><th className={th}>Parent</th><th className={th}>Check</th>
                </tr>
              </thead>
              <tbody>
                {[...bad, ...good].map((r) => (
                  <tr key={r.line} className={r.errors.length ? "bg-danger-soft/40" : undefined}>
                    <td className={`${td} tabular text-mute`}>{r.line}</td>
                    <td className={td}><b className="text-ink">{r.first_name} {r.last_name}</b>{r.admission_no && <span className="block text-xs text-mute">{r.admission_no}</span>}</td>
                    <td className={td}>{r.class_name}</td>
                    <td className={td}>{r.parent_name ?? "—"}{r.parent_phone && <span className="tabular block text-xs text-mute">{formatPhone(r.parent_phone)}</span>}</td>
                    <td className={td}>{r.errors.length ? <span className="text-xs text-danger">{r.errors.join(". ")}</span> : <Pill tone="ok">Ready</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>

          {result?.error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{result.error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="lg" onClick={submit} disabled={pending || good.length === 0 || (newClasses.length > 0 && !createClasses)}>
              {pending ? "Importing…" : `Import ${good.length} student${good.length === 1 ? "" : "s"}`}
            </Button>
            {bad.length > 0 && <span className="text-sm text-mute">Rows that need fixing are skipped. Fix them in the sheet and import them afterwards.</span>}
          </div>
        </>
      )}
    </div>
  );
}
