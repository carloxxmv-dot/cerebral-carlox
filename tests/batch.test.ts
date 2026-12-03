import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBatchDraft } from "../src/lib/local/batch";
const draft = {
  brandId: "own",
  networks: ["instagram"],
  format: "post",
  rows: [{ id: "one", title: "", caption: "Text", at: "", mediaIds: [] }],
};
test("batch restores incomplete editable drafts without manufacturing fields", () => {
  assert.deepEqual(parseBatchDraft(JSON.stringify(draft)), draft);
});
test("batch rejects malformed rows, networks, formats and duplicates before rendering", () => {
  for (const patch of [
    { rows: [null] },
    { rows: [{}] },
    { networks: ["unknown"] },
    { format: "bad" },
    { rows: [draft.rows[0], draft.rows[0]] },
    { rows: [{ ...draft.rows[0], mediaIds: [null] }] },
  ]) {
    const raw = JSON.stringify({ ...draft, ...patch });
    assert.throws(() => parseBatchDraft(raw));
  }
  assert.throws(() => parseBatchDraft("broken"));
});
