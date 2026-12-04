export const GOOGLE_APPS_SCRIPT_CODE = `// كود قاعدة بيانات البوابة - يُنسخ داخل Google Apps Script المرتبط بجدول البيانات
// (اختياري) ضع رمز أمان مشترك هنا وإذا تركته فارغاً يعمل بدون رمز
const SCRIPT_SECRET = "";

const PAGES_SHEET_NAME = "نصوص_الصفحات";
const LINKS_SHEET_NAME = "روابط_جوجل_درايف";

function getOrCreateSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let pagesSheet = ss.getSheetByName(PAGES_SHEET_NAME);
  if (!pagesSheet) {
    pagesSheet = ss.insertSheet(PAGES_SHEET_NAME);
    pagesSheet.setRightToLeft(true);
    pagesSheet.appendRow(["معرف_الصفحة", "اسم_الصفحة", "العنوان_الرئيسي", "العنوان_الفرعي", "النص_التعريفي"]);
  }

  let linksSheet = ss.getSheetByName(LINKS_SHEET_NAME);
  if (!linksSheet) {
    linksSheet = ss.insertSheet(LINKS_SHEET_NAME);
    linksSheet.setRightToLeft(true);
    linksSheet.appendRow(["معرف_الرابط", "معرف_القسم", "اسم_القسم", "عنوان_الرابط", "رابط_جوجل_درايف", "ملاحظات"]);
  }

  return { ss, pagesSheet, linksSheet };
}

function verifySecret_(candidate) {
  if (!SCRIPT_SECRET) return true;
  return String(candidate || "") === SCRIPT_SECRET;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const secret = e && e.parameter ? e.parameter.secret : "";
    if (!verifySecret_(secret)) {
      return jsonResponse_({ ok: false, error: "رمز الأمان غير صحيح." });
    }

    const { ss, pagesSheet, linksSheet } = getOrCreateSheets_();
    const pageValues = pagesSheet.getDataRange().getValues();
    const linkValues = linksSheet.getDataRange().getValues();

    const pages = [];
    for (let i = 1; i < pageValues.length; i++) {
      const r = pageValues[i];
      if (!r[0]) continue;
      pages.push({
        id: String(r[0]).trim(),
        navTitle: String(r[1] || "").trim(),
        heading: String(r[2] || "").trim(),
        subtitle: String(r[3] || "").trim(),
        body: String(r[4] || "").trim(),
      });
    }

    const links = [];
    for (let i = 1; i < linkValues.length; i++) {
      const r = linkValues[i];
      if (!r[1]) continue;
      links.push({
        id: String(r[0] || "").trim(),
        sectionKey: String(r[1] || "").trim(),
        sectionName: String(r[2] || "").trim(),
        title: String(r[3] || "").trim(),
        url: String(r[4] || "").trim(),
        description: String(r[5] || "").trim(),
      });
    }

    return jsonResponse_({
      ok: true,
      spreadsheetTitle: ss.getName(),
      spreadsheetUrl: ss.getUrl(),
      pages: pages,
      links: links,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!verifySecret_(body.secret)) {
      return jsonResponse_({ ok: false, error: "رمز الأمان غير صحيح." });
    }

    const { ss, pagesSheet, linksSheet } = getOrCreateSheets_();

    const pageRows = [["معرف_الصفحة", "اسم_الصفحة", "العنوان_الرئيسي", "العنوان_الفرعي", "النص_التعريفي"]];
    const incomingPages = Array.isArray(body.pages) ? body.pages : [];
    for (let i = 0; i < incomingPages.length; i++) {
      const p = incomingPages[i];
      pageRows.push([p.id || "", p.navTitle || "", p.heading || "", p.subtitle || "", p.body || ""]);
    }

    pagesSheet.clearContents();
    pagesSheet.getRange(1, 1, pageRows.length, 5).setValues(pageRows);

    const linkRows = [["معرف_الرابط", "معرف_القسم", "اسم_القسم", "عنوان_الرابط", "رابط_جوجل_درايف", "ملاحظات"]];
    const incomingLinks = Array.isArray(body.links) ? body.links : [];
    for (let i = 0; i < incomingLinks.length; i++) {
      const l = incomingLinks[i];
      linkRows.push([
        l.id || "",
        l.sectionKey || "",
        l.sectionName || "",
        l.title || "",
        l.url || "",
        l.description || "",
      ]);
    }

    linksSheet.clearContents();
    linksSheet.getRange(1, 1, linkRows.length, 6).setValues(linkRows);

    return jsonResponse_({
      ok: true,
      spreadsheetTitle: ss.getName(),
      spreadsheetUrl: ss.getUrl(),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
`;
