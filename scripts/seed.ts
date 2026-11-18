/**
 * Seeds the fictional demo school used in the prototype: St. Martha's, Magodo.
 *
 *   SEED_DATABASE_URL=postgres://… npm run db:seed            # refuses if the school exists
 *   SEED_DATABASE_URL=postgres://… npm run db:seed -- --reset # deletes and recreates it
 *
 * Staff and parents are created as invites keyed by phone number. Sign in with one of
 * these numbers and the matching role is claimed automatically:
 *   SEED_PROPRIETOR_PHONE (default +2348000000001)  Proprietor
 *   SEED_BURSAR_PHONE     (default +2348000000002)  Bursar
 *   SEED_TEACHER_PHONE    (default +2348000000003)  Class teacher, JSS 2
 *   SEED_GATE_PHONE       (default +2348000000004)  Gate officer
 *   SEED_PARENT_PHONE     (default +2348035412244)  Parent of Chidera (JSS 2) and David (Primary 2)
 *
 * Uses a direct database connection (the Supabase "connection string", as the postgres
 * role), which bypasses RLS. This script is the only place that should do that.
 */
import pg from "pg";

const url = process.env.SEED_DATABASE_URL;
if (!url) {
  console.error("Set SEED_DATABASE_URL to your database connection string.");
  process.exit(1);
}
const reset = process.argv.includes("--reset");
const PHONE = {
  proprietor: process.env.SEED_PROPRIETOR_PHONE ?? "+2348000000001",
  bursar: process.env.SEED_BURSAR_PHONE ?? "+2348000000002",
  teacher: process.env.SEED_TEACHER_PHONE ?? "+2348000000003",
  gate: process.env.SEED_GATE_PHONE ?? "+2348000000004",
  parent: process.env.SEED_PARENT_PHONE ?? "+2348035412244",
};

// Deterministic random numbers so every seed looks the same.
let s = 20261116;
const rnd = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

const MALE = ["Tunde", "Emeka", "Chinedu", "Ibrahim", "Segun", "Daniel", "Yusuf", "Kelechi", "Femi", "Tobi", "Uche", "Musa", "Ayo", "Obinna", "Damilola", "Samuel", "Kola", "Ifeanyi", "Bayo", "Nnamdi", "Sadiq", "Timi", "Chidi", "Dele", "Efe"];
const FEMALE = ["Amaka", "Kemi", "Zainab", "Ngozi", "Simi", "Aisha", "Tolu", "Ada", "Funke", "Blessing", "Halima", "Chioma", "Bisi", "Ebere", "Fatima", "Yetunde", "Nkechi", "Ruth", "Temi", "Hauwa", "Ife", "Joy", "Sade", "Ogechi", "Mary"];
const LAST = ["Adeyemi", "Okafor", "Bello", "Eze", "Balogun", "Nwosu", "Ibrahim", "Ogunleye", "Okeke", "Lawal", "Adebayo", "Chukwu", "Yusuf", "Olatunji", "Abubakar", "Akinola", "Onyeka", "Sanni", "Okonkwo", "Fashola", "Uzor", "Danjuma", "Ajayi", "Ekwueme", "Bassey", "Oladipo", "Falana", "Odesanya", "Etim", "Aliyu", "Ogbonna", "Salako", "Idowu", "Anyanwu", "Oyelaran", "Udoh", "Adewale", "Nwachukwu"];

const CLASSES: [string, string, number][] = [
  ["Nursery 1", "Nursery", 14], ["Nursery 2", "Nursery", 15],
  ["Primary 1", "Primary", 18], ["Primary 2", "Primary", 18], ["Primary 3", "Primary", 17],
  ["Primary 4", "Primary", 18], ["Primary 5", "Primary", 16], ["Primary 6", "Primary", 16],
  ["JSS 1", "Junior Secondary", 16], ["JSS 2", "Junior Secondary", 16], ["JSS 3", "Junior Secondary", 15],
  ["SSS 1", "Senior Secondary", 12], ["SSS 2", "Senior Secondary", 11], ["SSS 3", "Senior Secondary", 10],
];

async function main() {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  await db.query("begin");
  try {
    const existing = await db.query("select id from schools where slug = 'stmarthas'");
    if (existing.rowCount) {
      if (!reset) throw new Error("St. Martha's already exists. Run with --reset to recreate it.");
      await db.query("delete from schools where slug = 'stmarthas'");
    }
    const one = async (sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows[0].id as string;

    const school = await one(
      `insert into schools (slug, name, town, brand_color, sms_sender) values ('stmarthas', 'St. Martha''s', 'Magodo, Lagos', '#8B2F3A', 'StMarthas') returning id`,
    );
    const member = (role: string, name: string, phone: string) =>
      one("insert into school_members (school_id, role, full_name, phone, status) values ($1,$2,$3,$4,'invited') returning id", [school, role, name, phone]);
    await member("proprietor", "Adaeze Okoli", PHONE.proprietor);
    await member("bursar", "Blessing Olatunde", PHONE.bursar);
    const yusuf = await member("teacher", "Yusuf Bello", PHONE.teacher);
    await member("gate_officer", "Sunday Eze", PHONE.gate);
    await member("head_teacher", "Grace Adeyemi", "+2348000000005");
    const chioma = await member("teacher", "Chioma Eze", "+2348000000006");

    const sections = new Map<string, string>();
    for (const [i, name] of ["Nursery", "Primary", "Junior Secondary", "Senior Secondary"].entries()) {
      sections.set(name, await one("insert into sections (school_id, name, sort_order) values ($1,$2,$3) returning id", [school, name, i + 1]));
    }
    const classIds = new Map<string, string>();
    for (const [i, [name, section]] of CLASSES.entries()) {
      const teacher = name === "JSS 2" ? yusuf : name === "Primary 2" ? chioma : null;
      classIds.set(
        name,
        await one("insert into classes (school_id, section_id, name, sort_order, class_teacher_id) values ($1,$2,$3,$4,$5) returning id", [
          school, sections.get(section), name, i + 1, teacher,
        ]),
      );
    }

    const guardianByPhone = new Map<string, string>();
    const guardian = async (name: string, phone: string) => {
      if (!guardianByPhone.has(phone)) {
        guardianByPhone.set(phone, await one("insert into guardians (school_id, full_name, phone) values ($1,$2,$3) returning id", [school, name, phone]));
      }
      return guardianByPhone.get(phone)!;
    };
    let n = 0;
    const addStudent = async (cls: string, first: string, last: string, gender: string, parentName: string | null, parentPhone: string | null, rel = "Mother") => {
      n++;
      const id = await one(
        "insert into students (school_id, class_id, admission_no, first_name, last_name, gender) values ($1,$2,$3,$4,$5,$6) returning id",
        [school, classIds.get(cls), `SM/2026/${String(n).padStart(4, "0")}`, first, last, gender],
      );
      if (parentName && parentPhone) {
        const g = await guardian(parentName, parentPhone);
        await db.query("insert into student_guardians (school_id, student_id, guardian_id, relationship, is_primary) values ($1,$2,$3,$4,true)", [school, id, g, rel]);
      }
      return id;
    };

    // The demo family from the prototype.
    const chidera = await addStudent("JSS 2", "Chidera", "Nwankwo", "F", "Ifeoma Nwankwo", PHONE.parent);
    await addStudent("Primary 2", "David", "Nwankwo", "M", "Ifeoma Nwankwo", PHONE.parent);
    await db.query("insert into pickup_adults (school_id, student_id, full_name, relationship) values ($1,$2,'Chidi Nwankwo','Father')", [school, chidera]);

    for (const [cls, , size] of CLASSES) {
      for (let i = 0; i < size; i++) {
        const male = rnd() < 0.5;
        const last = pick(LAST);
        const parentFemale = rnd() < 0.62;
        const withParent = rnd() < 0.92;
        const phone = `+234803${String(1000000 + Math.floor(rnd() * 8999999))}`;
        await addStudent(cls, pick(male ? MALE : FEMALE), last, male ? "M" : "F",
          withParent ? `${pick(parentFemale ? FEMALE : MALE)} ${last}` : null, withParent ? phone : null, parentFemale ? "Mother" : "Father");
      }
    }

    await db.query("commit");
    console.log(`Seeded St. Martha's: ${n} students, ${guardianByPhone.size} parents, ${CLASSES.length} classes.`);
    console.log("Sign in with:", PHONE);
  } catch (e) {
    await db.query("rollback");
    console.error((e as Error).message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

main();
