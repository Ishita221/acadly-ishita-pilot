import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAktuCirculars } from "../services/aktu.js";
test("official circular parser preserves source dates and links without inventing audience or deadlines", () => {
  const html =
    '<table><tr><td><span id="rpAttachments_lblDepartment_0">Examination</span></td><td><span id="rpAttachments_lblTitle_0">Synthetic examination notice for parser test</span></td><td><span id="rpAttachments_lblCreateTs_0">13-Nov-2026</span></td><td><a id="rpAttachments_hlpkAttachment_0" href="http://fms.aktu.ac.in/Resources/Attachments/Circular/test.pdf">Open</a></td></tr></table>';
  const [notice] = parseAktuCirculars(html);
  assert.equal(notice.publishedAt, "2026-11-13T00:00:00.000Z");
  assert.equal(
    notice.documentUrl,
    "https://fms.aktu.ac.in/Resources/Attachments/Circular/test.pdf",
  );
  assert.equal(notice.deadline, null);
  assert.equal(notice.sample, false);
  assert.equal(notice.category, "Examination");
  assert.deepEqual(notice.courses, []);
  assert.throws(() =>
    parseAktuCirculars(html.replace("fms.aktu.ac.in", "evil.example")),
  );
  assert.throws(() =>
    parseAktuCirculars("<html>Source structure changed</html>"),
  );
});
