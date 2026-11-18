import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, expectDenied, type Db } from "./harness";
import { seedFixture, U, type Fixture } from "./fixtures";

let db: Db;
let F: Fixture;

beforeAll(async () => {
  db = await createTestDb();
  F = await seedFixture(db.root);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();

describe("tenant isolation between schools", () => {
  it("a proprietor sees only their own school and its students", async () => {
    await db.as(U.propA, async (q) => {
      expect(ids(await q("select id from schools"))).toEqual([F.schoolA]);
      expect(ids(await q("select id from students"))).toEqual([F.chidera, F.tobi, F.chinedu].sort());
      expect(ids(await q("select id from classes"))).toEqual([F.jss2, F.pri4].sort());
    });
    await db.as(U.propB, async (q) => {
      expect(ids(await q("select id from schools"))).toEqual([F.schoolB]);
      expect(ids(await q("select id from students"))).toEqual([F.bChild]);
    });
  });

  it("a proprietor cannot write into another school", async () => {
    await db.as(U.propA, async (q) => {
      await expectDenied(
        q("insert into students (school_id, class_id, admission_no, first_name, last_name) values ($1,$2,'X1','Eve','Intruder')", [
          F.schoolB,
          F.pri2B,
        ]),
      );
      expect(await q("update students set first_name = 'Hacked' where id = $1 returning id", [F.bChild])).toEqual([]);
      expect(await q("delete from students where id = $1 returning id", [F.bChild])).toEqual([]);
      expect(await q("update schools set name = 'Hacked' where id = $1 returning id", [F.schoolB])).toEqual([]);
      await expectDenied(
        q("insert into school_members (school_id, role, full_name, phone) values ($1,'bursar','Spy','+2348000000099')", [F.schoolB]),
      );
    });
    const [b] = (await db.root.query("select first_name from students where id = $1", [F.bChild])).rows;
    expect(b.first_name).toBe("Ada");
  });

  it("rows cannot point across schools, even for the database owner", async () => {
    await expect(
      db.root.query(
        "insert into students (school_id, class_id, admission_no, first_name, last_name) values ($1,$2,'X2','Cross','Wired')",
        [F.schoolA, F.pri2B],
      ),
    ).rejects.toThrow(/foreign key/);
    await expect(
      db.root.query("insert into student_guardians (school_id, student_id, guardian_id) values ($1,$2,$3)", [
        F.schoolB,
        F.bChild,
        F.gParentA,
      ]),
    ).rejects.toThrow(/foreign key/);
  });

  it("school_id can never be changed by a user", async () => {
    await db.as(U.propA, async (q) => {
      await expectDenied(q("update students set school_id = $1 where id = $2", [F.schoolB, F.chidera]));
      await expectDenied(q("update school_members set school_id = $1", [F.schoolB]));
      await expectDenied(q("update school_members set user_id = $1", [U.stranger]));
    });
  });

  it("signed-out visitors and strangers see nothing", async () => {
    await db.as(null, async (q) => {
      await expectDenied(q("select id from schools"));
      await expectDenied(q("select id from students"));
    });
    await db.as(U.stranger, async (q) => {
      expect(await q("select id from schools")).toEqual([]);
      expect(await q("select id from students")).toEqual([]);
      expect(await q("select id from guardians")).toEqual([]);
      expect(await q("select id from school_members")).toEqual([]);
    });
  });
});

describe("what each role can see inside a school", () => {
  it("a teacher sees only the children in their own class", async () => {
    await db.as(U.teacherA, async (q) => {
      expect(ids(await q("select id from students"))).toEqual([F.chidera, F.tobi].sort());
      // Guardians of their class, not of other classes.
      expect(ids(await q("select id from guardians"))).toEqual([F.gParentA, F.gBothA].sort());
      await expectDenied(
        q("insert into students (school_id, class_id, admission_no, first_name, last_name) values ($1,$2,'T1','No','Way')", [
          F.schoolA,
          F.jss2,
        ]),
      );
    });
  });

  it("a gate officer sees every child but cannot change records", async () => {
    await db.as(U.gateA, async (q) => {
      expect((await q("select id from students")).length).toBe(3);
      expect(await q("select id from guardians")).toEqual([]);
      expect(await q("update students set first_name = 'X' returning id")).toEqual([]);
    });
  });

  it("a parent sees only their own children and their own guardian record", async () => {
    await db.as(U.parentA, async (q) => {
      expect(ids(await q("select id from students"))).toEqual([F.tobi]);
      expect(ids(await q("select id from guardians"))).toEqual([F.gParentA]);
      expect(ids(await q("select id from schools"))).toEqual([F.schoolA]);
      // Parents cannot read the staff list.
      expect(await q("select id from school_members")).toEqual([]);
      expect(await q("select id from audit_log")).toEqual([]);
    });
  });

  it("one parent with children at two schools sees both, and nothing else", async () => {
    await db.as(U.parentBoth, async (q) => {
      expect(ids(await q("select id from students"))).toEqual([F.chidera, F.bChild].sort());
      const schools = await q<{ slug: string; is_guardian: boolean; roles: string }>("select slug, is_guardian, roles from my_schools()");
      expect(schools.map((s) => s.slug)).toEqual(["greenfield", "stmarthas"]);
      expect(schools.every((s) => s.is_guardian)).toBe(true);
    });
  });

  it("a parent can authorise a pickup adult for their own child only", async () => {
    await db.as(U.parentA, async (q) => {
      const [row] = await q("insert into pickup_adults (school_id, student_id, full_name, relationship) values ($1,$2,'Ngozi Adebayo','Aunt') returning id", [
        F.schoolA,
        F.tobi,
      ]);
      expect(row.id).toBeTruthy();
      await expectDenied(
        q("insert into pickup_adults (school_id, student_id, full_name, relationship) values ($1,$2,'Stranger Danger','Driver')", [
          F.schoolA,
          F.chidera,
        ]),
      );
    });
  });

  it("only the proprietor changes school settings and staff; the bursar manages records", async () => {
    await db.as(U.bursarA, async (q) => {
      expect(await q("update schools set brand_color = '#000000' returning id")).toEqual([]);
      await expectDenied(q("insert into school_members (school_id, role, full_name, phone) values ($1,'teacher','New Teacher','+2348000000050')", [F.schoolA]));
      const [s] = await q("insert into students (school_id, class_id, admission_no, first_name, last_name) values ($1,$2,'SM/0099','Zainab','Bello') returning id", [
        F.schoolA,
        F.pri4,
      ]);
      expect(s.id).toBeTruthy();
    });
    await db.as(U.propA, async (q) => {
      expect(await q("update schools set brand_color = '#8B2F3A' returning id")).toHaveLength(1);
      const [m] = await q("insert into school_members (school_id, role, full_name, phone) values ($1,'teacher','New Teacher','+2348000000050') returning id", [F.schoolA]);
      expect(m.id).toBeTruthy();
      // A proprietor cannot attach someone else's account directly; invites go by phone.
      await expectDenied(
        q("insert into school_members (school_id, user_id, role, full_name) values ($1,$2,'teacher','Hijack')", [F.schoolA, U.stranger]),
      );
    });
  });

  it("a head teacher sees the whole roll but not the audit log", async () => {
    await db.as(U.headA, async (q) => {
      expect((await q("select id from students")).length).toBe(3);
      expect(await q("select id from audit_log")).toEqual([]);
    });
  });

  it("every student change is written to the audit log, visible to the proprietor", async () => {
    await db.as(U.propA, async (q) => {
      await q("update students set other_names = 'Ngozi' where id = $1", [F.chidera]);
      const rows = await q<{ action: string; table_name: string; actor: string }>(
        "select action, table_name, actor from audit_log where row_id = $1 order by at desc limit 1",
        [F.chidera],
      );
      expect(rows[0]).toMatchObject({ action: "update", table_name: "students", actor: U.propA });
      await expectDenied(q("insert into audit_log (school_id, action, table_name) values ($1,'insert','x')", [F.schoolA]));
    });
  });

  it("a school always keeps an active proprietor", async () => {
    await db.as(U.propA, async (q) => {
      await expect(q("update school_members set status = 'suspended' where user_id = $1", [U.propA])).rejects.toThrow(
        /at least one active proprietor/,
      );
      await expect(q("delete from school_members where user_id = $1", [U.propA])).rejects.toThrow(/at least one active proprietor/);
    });
  });
});

describe("onboarding functions", () => {
  it("anyone signed in can create a school and becomes its proprietor", async () => {
    await db.as(U.stranger, async (q) => {
      const [s] = await q<{ id: string; slug: string }>("select * from create_school('Corona Academy', 'corona', 'Ade Bello', 'Ikeja')");
      expect(s.slug).toBe("corona");
      const mine = await q<{ slug: string; roles: string[] }>("select slug, roles::text[] from my_schools()");
      expect(mine).toEqual([{ slug: "corona", roles: ["proprietor"] }]);
      expect((await q("select name from sections order by sort_order")).map((r) => r.name)).toEqual([
        "Nursery",
        "Primary",
        "Junior Secondary",
        "Senior Secondary",
      ]);
      // Still cannot see the other schools.
      expect((await q("select id from schools")).length).toBe(1);
      await expect(q("select * from create_school('Copycat', 'stmarthas', 'X Y')")).rejects.toThrow(/web address is taken/);
      await expect(q("select * from create_school('Bad', 'Bad Slug!', 'X Y')")).rejects.toThrow(/check constraint/);
    });
  });

  it("signed-out visitors cannot create schools", async () => {
    await db.as(null, async (q) => {
      await expectDenied(q("select * from create_school('Ghost', 'ghost', 'No One')"));
    });
  });

  it("signing in with an invited phone claims the staff invite and guardian record", async () => {
    await db.root.query(
      "insert into school_members (school_id, role, full_name, phone) values ($1, 'teacher', 'Chioma Eze', '+2348030000401')",
      [F.schoolA],
    );
    await db.root.query("insert into guardians (school_id, full_name, phone) values ($1, 'Chioma Eze', '+2348030000401')", [F.schoolB]);
    await db.as(U.invitee, async (q) => {
      expect(await q("select id from schools")).toEqual([]);
      const [{ claim_by_phone }] = await q<{ claim_by_phone: number }>("select claim_by_phone()");
      expect(claim_by_phone).toBe(2);
      const mine = await q<{ slug: string; roles: string[]; is_guardian: boolean }>(
        "select slug, roles::text[], is_guardian from my_schools()",
      );
      expect(mine).toEqual([
        { slug: "greenfield", roles: [], is_guardian: true },
        { slug: "stmarthas", roles: ["teacher"], is_guardian: false },
      ]);
      // Claiming twice links nothing new.
      const [again] = await q<{ claim_by_phone: number }>("select claim_by_phone()");
      expect(again.claim_by_phone).toBe(0);
    });
  });
});
