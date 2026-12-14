import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The production Supabase schema is applied manually (see DEPLOYMENT.md), so it
// must contain every table the API queries. Missing shared-finance tables were
// the cause of the 500s in the "Compartido" section (BUG-04).
const schema = readFileSync(
  fileURLToPath(new URL("../../supabase/schema.sql", import.meta.url)),
  "utf8",
);

const SHARED_TABLES = [
  "friendships",
  "shared_accounts",
  "shared_account_members",
  "shared_entries",
  "peer_loans",
  "peer_loan_payments",
  "shared_goals",
  "shared_goal_contributions",
  "activity_logs",
];

describe("supabase/schema.sql", () => {
  it.each(SHARED_TABLES)("creates the %s table", (table) => {
    expect(schema).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
  });

  it("adds the terms columns required by the User entity", () => {
    expect(schema).toContain("accepted_terms");
    expect(schema).toContain("CREATE TABLE IF NOT EXISTS public.password_reset_tokens");
  });

  it("includes the profile and fixed-expense additions (FEAT-03/FEAT-05)", () => {
    expect(schema).toContain("avatar_url");
    expect(schema).toContain("CREATE TABLE IF NOT EXISTS public.fixed_expenses");
  });

  it("includes the automatic-grouping columns (FEAT-04)", () => {
    expect(schema).toContain("auto_consolidate_transactions");
    expect(schema).toContain("consolidated_dates jsonb");
  });
});
