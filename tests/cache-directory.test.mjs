import assert from "node:assert/strict";
import test from "node:test";
import { externalCacheFileName, scanSessionFiles } from "../cache-directory.mjs";

test("creates a stable filesystem-safe filename for an external document session", () => {
  const filename = externalCacheFileName("abc123:def456/model profile");
  assert.equal(filename, "researchlens-session-abc123_def456_model_profile.json");
  assert.ok(!/[\\/:*?\"<>|]/.test(filename));
});

test("counts and deletes only matching session files, preserving backups and unrelated entries", async () => {
  const name = externalCacheFileName("doc:profile");
  const session = JSON.stringify({ key: "doc:profile", pages: [[]] });
  const file = text => ({ kind: "file", getFile: async () => ({ text: async () => text, size: text.length }) });
  const entries = new Map([
    [name, file(session)],
    ["researchlens-session-backup.json", file(session)],
    ["researchlens-session-other.json", file('{"key":"other"}')],
    ["researchlens-session-folder.json", { kind: "directory" }],
    ["notes.json", file(session)],
    ["paper.pdf", file("PDF")]
  ]);
  const handle = {
    queryPermission: async () => "granted",
    entries: () => entries.entries(),
    removeEntry: async name => entries.delete(name)
  };
  const usage = { count: 1, bytes: session.length, failed: 0 };
  assert.deepEqual(await scanSessionFiles(handle), usage);
  assert.equal(entries.size, 6);
  assert.deepEqual(await scanSessionFiles(handle, true), usage);
  assert.equal(entries.has(name), false);
  assert.equal(entries.size, 5);
});

test("reports directory permission and file failures without claiming success", async () => {
  const handle = {
    queryPermission: async () => "prompt",
    entries: () => [[externalCacheFileName("doc"), {
      kind: "file",
      getFile: async () => ({ text: async () => '{"key":"doc","pages":[]}', size: 24 })
    }]],
    removeEntry: async () => { throw new Error("locked"); }
  };
  await assert.rejects(scanSessionFiles(handle, true), /重新授权/);
  handle.queryPermission = async () => "granted";
  assert.deepEqual(await scanSessionFiles(handle, true), { count: 0, bytes: 0, failed: 1 });
});
