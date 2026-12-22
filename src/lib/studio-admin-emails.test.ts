import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseStudioAdminEmails } from "./studio-admin-emails.ts";

describe("studio admin email configuration", () => {
  it("normalizes and combines comma-separated owner emails", () => {
    const emails = parseStudioAdminEmails([
      " Kagunya@example.com, Randy@example.com ",
      "kagunya@example.com",
    ]);

    assert.deepEqual([...emails], ["kagunya@example.com", "randy@example.com"]);
  });

  it("ignores empty configuration values", () => {
    assert.equal(parseStudioAdminEmails(["", " , "]).size, 0);
  });
});
