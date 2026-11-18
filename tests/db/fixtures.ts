import type pg from "pg";

/**
 * Two schools and a cast of users covering every role.
 * School A: St. Martha's (Magodo). School B: Greenfield (Lekki).
 */
export const U = {
  propA: "a0000000-0000-4000-8000-000000000001",
  bursarA: "a0000000-0000-4000-8000-000000000002",
  teacherA: "a0000000-0000-4000-8000-000000000003",
  gateA: "a0000000-0000-4000-8000-000000000004",
  headA: "a0000000-0000-4000-8000-000000000005",
  parentA: "a0000000-0000-4000-8000-000000000006",
  propB: "b0000000-0000-4000-8000-000000000001",
  parentBoth: "c0000000-0000-4000-8000-000000000001",
  stranger: "d0000000-0000-4000-8000-000000000001",
  invitee: "e0000000-0000-4000-8000-000000000001",
} as const;

export const PHONE = {
  propA: "2348030000001",
  bursarA: "2348030000002",
  teacherA: "2348030000003",
  gateA: "2348030000004",
  headA: "2348030000005",
  parentA: "2348030000006",
  propB: "2348030000101",
  parentBoth: "2348030000201",
  stranger: "2348030000301",
  invitee: "2348030000401",
} as const;

export type Fixture = Awaited<ReturnType<typeof seedFixture>>;

export async function seedFixture(root: pg.Client) {
  for (const [k, id] of Object.entries(U)) {
    await root.query("insert into auth.users (id, phone) values ($1, $2)", [id, PHONE[k as keyof typeof PHONE]]);
  }
  const one = async (sql: string, params: unknown[]) => (await root.query(sql, params)).rows[0].id as string;

  const schoolA = await one(
    "insert into schools (slug, name, town) values ('stmarthas', 'St. Martha''s', 'Magodo') returning id", [],
  );
  const schoolB = await one(
    "insert into schools (slug, name, town) values ('greenfield', 'Greenfield', 'Lekki') returning id", [],
  );

  const member = (school: string, user: string | null, role: string, name: string, phone: string | null, status = "active") =>
    one(
      "insert into school_members (school_id, user_id, role, full_name, phone, status) values ($1,$2,$3,$4,$5,$6) returning id",
      [school, user, role, name, phone, status],
    );
  await member(schoolA, U.propA, "proprietor", "Adaeze Okoli", "+" + PHONE.propA);
  await member(schoolA, U.bursarA, "bursar", "Blessing Olatunde", "+" + PHONE.bursarA);
  const teacherMember = await member(schoolA, U.teacherA, "teacher", "Yusuf Bello", "+" + PHONE.teacherA);
  await member(schoolA, U.gateA, "gate_officer", "Sunday Eze", "+" + PHONE.gateA);
  await member(schoolA, U.headA, "head_teacher", "Grace Adeyemi", "+" + PHONE.headA);
  await member(schoolB, U.propB, "proprietor", "Tunde Bakare", "+" + PHONE.propB);

  const secA = await one("insert into sections (school_id, name) values ($1, 'Junior Secondary') returning id", [schoolA]);
  const secA2 = await one("insert into sections (school_id, name) values ($1, 'Primary') returning id", [schoolA]);
  const secB = await one("insert into sections (school_id, name) values ($1, 'Primary') returning id", [schoolB]);
  const jss2 = await one(
    "insert into classes (school_id, section_id, name, class_teacher_id) values ($1,$2,'JSS 2',$3) returning id",
    [schoolA, secA, teacherMember],
  );
  const pri4 = await one("insert into classes (school_id, section_id, name) values ($1,$2,'Primary 4') returning id", [schoolA, secA2]);
  const pri2B = await one("insert into classes (school_id, section_id, name) values ($1,$2,'Primary 2') returning id", [schoolB, secB]);

  const student = (school: string, cls: string, adm: string, first: string, last: string) =>
    one(
      "insert into students (school_id, class_id, admission_no, first_name, last_name) values ($1,$2,$3,$4,$5) returning id",
      [school, cls, adm, first, last],
    );
  const chidera = await student(schoolA, jss2, "SM/0001", "Chidera", "Nwankwo");
  const tobi = await student(schoolA, jss2, "SM/0002", "Tobi", "Adebayo");
  const chinedu = await student(schoolA, pri4, "SM/0003", "Chinedu", "Adewumi");
  const bChild = await student(schoolB, pri2B, "GF/0001", "Ada", "Nwankwo");

  const guardian = (school: string, user: string | null, name: string, phone: string) =>
    one("insert into guardians (school_id, user_id, full_name, phone) values ($1,$2,$3,$4) returning id", [school, user, name, phone]);
  const gParentA = await guardian(schoolA, U.parentA, "Wale Adebayo", "+" + PHONE.parentA);
  const gBothA = await guardian(schoolA, U.parentBoth, "Ifeoma Nwankwo", "+" + PHONE.parentBoth);
  const gBothB = await guardian(schoolB, U.parentBoth, "Ifeoma Nwankwo", "+" + PHONE.parentBoth);
  const gChinedu = await guardian(schoolA, null, "Oluwatobi Adewumi", "+2348023315566");

  const link = (school: string, s: string, g: string) =>
    root.query("insert into student_guardians (school_id, student_id, guardian_id) values ($1,$2,$3)", [school, s, g]);
  await link(schoolA, tobi, gParentA);
  await link(schoolA, chidera, gBothA);
  await link(schoolB, bChild, gBothB);
  await link(schoolA, chinedu, gChinedu);

  return { schoolA, schoolB, jss2, pri4, pri2B, secA, secB, chidera, tobi, chinedu, bChild, gParentA, gBothA, gChinedu, teacherMember };
}
