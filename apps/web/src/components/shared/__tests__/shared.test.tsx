import * as React from "react";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToString } from "react-dom/server";
import { FolderKanban } from "lucide-react";
import { EmptyState, PriorityBadge, StatusBadge } from "../index";
import { formatDate, getInitials } from "../../../lib/utils";

describe("shared components", () => {
  it("StatusBadge renders the status label", () => {
    const html = renderToString(<StatusBadge status="in-progress" />);
    assert.ok(html.includes("In Progress"));
  });

  it("PriorityBadge renders the priority label", () => {
    const html = renderToString(<PriorityBadge priority="highest" />);
    assert.ok(html.includes("Highest"));
  });

  it("EmptyState renders title and description", () => {
    const html = renderToString(
      <EmptyState icon={FolderKanban} title="Nothing here" description="Create something" />,
    );
    assert.ok(html.includes("Nothing here"));
    assert.ok(html.includes("Create something"));
  });
});

describe("lib utils", () => {
  it("getInitials handles names and empties", () => {
    assert.equal(getInitials("Ada Lovelace"), "AL");
    assert.equal(getInitials("ada"), "A");
    assert.equal(getInitials(""), "?");
    assert.equal(getInitials(null), "?");
  });

  it("formatDate handles nulls and dates", () => {
    assert.equal(formatDate(null), "—");
    assert.equal(formatDate("not-a-date"), "—");
    assert.ok(formatDate("2026-01-05T12:00:00.000Z").length > 0);
  });
});
