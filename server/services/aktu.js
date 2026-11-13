import { load } from "cheerio";
const sourceUrl =
  "https://erp.aktu.ac.in/Webpages/Public/Circular/frmCircularForWebsite.aspx";
const months = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};
async function bodyWithLimit(response, limit = 16 * 1024 * 1024) {
  const parts = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit)
      throw Error("Official source exceeded the configured size limit");
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString("utf8");
}
export function parseAktuCirculars(html, limit = 100) {
  const first = html.indexOf('id="rpAttachments_lblTitle_');
  const start = first >= 0 ? html.lastIndexOf("<tr", first) : -1;
  const next = html.indexOf('id="rpAttachments_hlpkAttachment_' + limit + '"');
  const end =
    next >= 0
      ? html.lastIndexOf("<tr", next)
      : html.indexOf("</tbody>", Math.max(first, 0));
  const fragment =
    start >= 0
      ? html.slice(
          start,
          end > start ? end : Math.min(start + 2 * 1024 * 1024, html.length),
        )
      : html.slice(0, 2 * 1024 * 1024);
  const $ = load("<table><tbody>" + fragment + "</tbody></table>"),
    notices = [];
  $('a[id^="rpAttachments_hlpkAttachment_"]')
    .slice(0, limit)
    .each((_, anchor) => {
      const row = $(anchor).closest("tr");
      const fullTitle = row
        .find('[id^="rpAttachments_lblTitle_"]')
        .text()
        .trim()
        .replace(/\s+/g, " ");
      const date = row.find('[id^="rpAttachments_lblCreateTs_"]').text().trim();
      const department = row
        .find('[id^="rpAttachments_lblDepartment_"]')
        .text()
        .trim();
      const match = date.match(/^(\d{1,2})-([A-Z][a-z]{2})-(\d{4})$/);
      if (!fullTitle || !match || months[match[2]] === undefined) return;
      let document;
      try {
        document = new URL($(anchor).attr("href"), sourceUrl);
      } catch {
        return;
      }
      if (
        !(
          document.hostname === "aktu.ac.in" ||
          document.hostname.endsWith(".aktu.ac.in")
        ) ||
        !["https:", "http:"].includes(document.protocol)
      )
        return;
      // The official listing currently publishes HTTP attachment URLs. HTTPS availability is verified separately.
      document.protocol = "https:";
      document.username = "";
      document.password = "";
      document.port = "";
      const publishedAt = new Date(
        Date.UTC(Number(match[3]), months[match[2]], Number(match[1])),
      );
      if (publishedAt.getUTCDate() !== Number(match[1])) return;
      const category = /admit\s*card|प्रवेश\s*पत्र/i.test(fullTitle)
        ? "Admit cards"
        : /scholarship|छात्रवृत्ति/i.test(fullTitle)
          ? "Scholarships"
          : /result|परिणाम/i.test(fullTitle)
            ? "Results"
            : /examination|exam\s|परीक्षा/i.test(fullTitle)
              ? "Examination"
              : /academic\s*calendar|शैक्षणिक\s*कैलेंडर/i.test(fullTitle)
                ? "Academic calendar"
                : "General";
      notices.push({
        id: document.pathname,
        title:
          fullTitle.length > 250 ? fullTitle.slice(0, 247) + "…" : fullTitle,
        body: `${fullTitle}\n\nPublished by ${department || "AKTU"}. Audience, deadline, action steps and required documents have not been automatically extracted. Read the original university document before taking action.`,
        category,
        university: "AKTU",
        courses: [],
        branches: [],
        academicYears: [],
        semesters: [],
        publishedAt: publishedAt.toISOString(),
        deadline: null,
        priority: "normal",
        sourceName: `AKTU${department ? " · " + department : ""}`,
        sourceUrl,
        documentUrl: document.href,
        sample: false,
      });
    });
  if (!notices.length)
    throw Error(
      "No circular records could be verified in the official source structure",
    );
  return notices;
}
export class AktuPublicAdapter {
  id = "aktu-public-circulars";
  async fetch() {
    const robots = await fetch("https://erp.aktu.ac.in/robots.txt", {
      signal: AbortSignal.timeout(15000),
    });
    if (robots.status === 200) {
      const text = await bodyWithLimit(robots, 128 * 1024);
      for (const line of text.split("\n")) {
        const match = line.match(/^\s*Disallow:\s*(\S+)/i);
        if (
          match &&
          new URL(sourceUrl).pathname.startsWith(match[1].replace(/\*.*$/, ""))
        )
          throw Error("Official source disallows automated access");
      }
    } else if (robots.status !== 404)
      throw Error("Could not verify official source access policy");
    let url = sourceUrl;
    const cookies = new Map();
    for (let redirects = 0; redirects < 4; redirects++) {
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(25000),
        headers: {
          "User-Agent": "Acadly-Academic-Notification-Importer/1.0",
          Cookie: Array.from(cookies, ([k, v]) => `${k}=${v}`).join("; "),
        },
      });
      for (const entry of response.headers.getSetCookie()) {
        const pair = entry.split(";")[0],
          index = pair.indexOf("=");
        cookies.set(pair.slice(0, index), pair.slice(index + 1));
      }
      if (response.status >= 300 && response.status < 400) {
        const next = new URL(response.headers.get("location"), url);
        await response.body?.cancel();
        if (next.hostname !== "erp.aktu.ac.in" || next.protocol !== "https:")
          throw Error(
            "Official source redirected outside the permitted origin",
          );
        url = next.href;
        continue;
      }
      if (!response.ok)
        throw Error("Official university source is unavailable");
      return parseAktuCirculars(await bodyWithLimit(response));
    }
    throw Error(
      "Official source could not be reached within the redirect limit",
    );
  }
}
