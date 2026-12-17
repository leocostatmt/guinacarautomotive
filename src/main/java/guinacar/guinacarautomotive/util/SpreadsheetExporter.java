package guinacar.guinacarautomotive.util;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Gerador leve e nativo (Java 17, sem dependências externas) de planilhas
 * Excel (.xlsx / OOXML multi-abas) e CSV (UTF-8 com BOM para Excel/Google Sheets).
 */
public final class SpreadsheetExporter {

    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");

    private SpreadsheetExporter() {
    }

    public enum CellType {
        TEXT, CURRENCY, DECIMAL, INTEGER
    }

    public record Cell(CellType type, String textValue, BigDecimal numericValue) {

        public static Cell text(Object val) {
            return new Cell(CellType.TEXT, val != null ? String.valueOf(val) : "", null);
        }

        public static Cell currency(BigDecimal val) {
            return val == null
                    ? new Cell(CellType.TEXT, "", null)
                    : new Cell(CellType.CURRENCY, null, val);
        }

        public static Cell decimal(BigDecimal val) {
            return val == null
                    ? new Cell(CellType.TEXT, "", null)
                    : new Cell(CellType.DECIMAL, null, val);
        }

        public static Cell integer(Number val) {
            return val == null
                    ? new Cell(CellType.TEXT, "", null)
                    : new Cell(CellType.INTEGER, null, BigDecimal.valueOf(val.longValue()));
        }
    }

    public record SheetData(String name, List<String> headers, List<List<Cell>> rows) {}

    public static byte[] toXlsx(List<SheetData> sheets) {
        if (sheets == null || sheets.isEmpty()) {
            throw new IllegalArgumentException("Ao menos uma aba é necessária para gerar o XLSX.");
        }

        List<String> safeNames = sanitizeSheetNames(sheets);

        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {

            writeEntry(zos, "[Content_Types].xml", buildContentTypes(sheets.size()));
            writeEntry(zos, "_rels/.rels", buildRootRels());
            writeEntry(zos, "xl/workbook.xml", buildWorkbook(safeNames));
            writeEntry(zos, "xl/_rels/workbook.xml.rels", buildWorkbookRels(sheets.size()));
            writeEntry(zos, "xl/styles.xml", buildStyles());

            for (int i = 0; i < sheets.size(); i++) {
                writeEntry(zos, "xl/worksheets/sheet" + (i + 1) + ".xml", buildSheetXml(sheets.get(i)));
            }

            zos.finish();
            return baos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Falha ao gerar planilha Excel (.xlsx)", e);
        }
    }

    public static byte[] toCsv(SheetData sheet) {
        DecimalFormatSymbols syms = DecimalFormatSymbols.getInstance(PT_BR);
        DecimalFormat decFmt = new DecimalFormat("0.00", syms);
        DecimalFormat intFmt = new DecimalFormat("0", syms);

        StringBuilder sb = new StringBuilder("\uFEFF");
        List<String> headers = sheet.headers();
        for (int i = 0; i < headers.size(); i++) {
            if (i > 0) sb.append(';');
            sb.append(csvEscape(neutralizarFormula(headers.get(i))));
        }
        sb.append("\r\n");

        for (List<Cell> row : sheet.rows()) {
            for (int i = 0; i < headers.size(); i++) {
                if (i > 0) sb.append(';');
                Cell cell = i < row.size() && row.get(i) != null ? row.get(i) : Cell.text("");
                String val = switch (cell.type()) {
                    case CURRENCY, DECIMAL -> cell.numericValue() != null ? decFmt.format(cell.numericValue()) : "";
                    case INTEGER -> cell.numericValue() != null ? intFmt.format(cell.numericValue()) : "";
                    case TEXT -> neutralizarFormula(cell.textValue() != null ? cell.textValue() : "");
                };
                sb.append(csvEscape(val));
            }
            sb.append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    /**
     * Neutraliza CSV / Excel Formula Injection (OWASP) prefixando células de texto que
     * começam com '=', '+', '-', '@', TAB ou CR com apóstrofo simples, sem alterar células numéricas.
     */
    public static String neutralizarFormula(String value) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        int idx = 0;
        while (idx < value.length() && value.charAt(idx) == ' ') {
            idx++;
        }
        if (idx < value.length()) {
            char first = value.charAt(idx);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                return "'" + value;
            }
        }
        return value;
    }

    private static String csvEscape(String value) {
        if (value == null) return "";
        String clean = value.replace("\r\n", " ").replace('\n', ' ').replace('\r', ' ');
        if (clean.contains(";") || clean.contains("\"") || clean.contains(",")) {
            return "\"" + clean.replace("\"", "\"\"") + "\"";
        }
        return clean;
    }

    private static List<String> sanitizeSheetNames(List<SheetData> sheets) {
        Set<String> used = new HashSet<>();
        java.util.ArrayList<String> out = new java.util.ArrayList<>(sheets.size());
        for (int i = 0; i < sheets.size(); i++) {
            String raw = sheets.get(i).name();
            if (raw == null || raw.isBlank()) {
                raw = "Dados " + (i + 1);
            }
            String cleaned = raw.replaceAll("[\\\\/?*\\[\\]:]", "-").trim();
            if (cleaned.isEmpty()) cleaned = "Dados " + (i + 1);
            if (cleaned.length() > 31) cleaned = cleaned.substring(0, 31).trim();

            String candidate = cleaned;
            int suffix = 2;
            while (!used.add(candidate.toLowerCase(Locale.ROOT))) {
                String tag = " (" + suffix++ + ")";
                int maxBase = Math.max(1, 31 - tag.length());
                candidate = (cleaned.length() > maxBase ? cleaned.substring(0, maxBase) : cleaned) + tag;
            }
            out.add(candidate);
        }
        return out;
    }

    private static void writeEntry(ZipOutputStream zos, String name, String content) throws IOException {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content.getBytes(StandardCharsets.UTF_8));
        zos.closeEntry();
    }

    private static String buildContentTypes(int sheetCount) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        sb.append("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">");
        sb.append("<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>");
        sb.append("<Default Extension=\"xml\" ContentType=\"application/xml\"/>");
        sb.append("<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>");
        sb.append("<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
        for (int i = 1; i <= sheetCount; i++) {
            sb.append("<Override PartName=\"/xl/worksheets/sheet").append(i)
              .append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
        }
        sb.append("</Types>");
        return sb.toString();
    }

    private static String buildRootRels() {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>"
                + "</Relationships>";
    }

    private static String buildWorkbook(List<String> sheetNames) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        sb.append("<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" ")
          .append("xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">");
        sb.append("<sheets>");
        for (int i = 0; i < sheetNames.size(); i++) {
            sb.append("<sheet name=\"").append(xmlEscape(sheetNames.get(i)))
              .append("\" sheetId=\"").append(i + 1)
              .append("\" r:id=\"rId").append(i + 1).append("\"/>");
        }
        sb.append("</sheets></workbook>");
        return sb.toString();
    }

    private static String buildWorkbookRels(int sheetCount) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        sb.append("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        for (int i = 1; i <= sheetCount; i++) {
            sb.append("<Relationship Id=\"rId").append(i)
              .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet")
              .append(i).append(".xml\"/>");
        }
        sb.append("<Relationship Id=\"rId").append(sheetCount + 1)
          .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
        sb.append("</Relationships>");
        return sb.toString();
    }

    private static String buildStyles() {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                + "<numFmts count=\"3\">"
                + "<numFmt numFmtId=\"164\" formatCode=\"&quot;R$ &quot;#,##0.00\"/>"
                + "<numFmt numFmtId=\"165\" formatCode=\"#,##0.00\"/>"
                + "<numFmt numFmtId=\"166\" formatCode=\"#,##0\"/>"
                + "</numFmts>"
                + "<fonts count=\"2\">"
                + "<font><sz val=\"10\"/><color rgb=\"FF111827\"/><name val=\"Calibri\"/></font>"
                + "<font><b/><sz val=\"10\"/><color rgb=\"FFFFFFFF\"/><name val=\"Calibri\"/></font>"
                + "</fonts>"
                + "<fills count=\"3\">"
                + "<fill><patternFill patternType=\"none\"/></fill>"
                + "<fill><patternFill patternType=\"gray125\"/></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF18181B\"/><bgColor indexed=\"64\"/></patternFill></fill>"
                + "</fills>"
                + "<borders count=\"2\">"
                + "<border><left/><right/><top/><bottom/><diagonal/></border>"
                + "<border><left style=\"thin\"><color rgb=\"FFE5E7EB\"/></left><right style=\"thin\"><color rgb=\"FFE5E7EB\"/></right><top style=\"thin\"><color rgb=\"FFE5E7EB\"/></top><bottom style=\"thin\"><color rgb=\"FFE5E7EB\"/></bottom><diagonal/></border>"
                + "</borders>"
                + "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + "<cellXfs count=\"5\">"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"165\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"166\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\"/></xf>"
                + "</cellXfs>"
                + "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles>"
                + "</styleSheet>";
    }

    private static String buildSheetXml(SheetData sheet) {
        List<String> headers = sheet.headers();
        List<List<Cell>> rows = sheet.rows();
        int colCount = headers.size();

        int[] maxWidths = new int[colCount];
        for (int c = 0; c < colCount; c++) {
            maxWidths[c] = Math.max(10, headers.get(c) != null ? headers.get(c).length() + 4 : 12);
        }
        for (List<Cell> row : rows) {
            for (int c = 0; c < colCount; c++) {
                if (c < row.size() && row.get(c) != null) {
                    Cell cell = row.get(c);
                    int len = switch (cell.type()) {
                        case CURRENCY -> 15;
                        case DECIMAL, INTEGER -> 12;
                        case TEXT -> cell.textValue() != null ? cell.textValue().length() + 2 : 0;
                    };
                    if (len > maxWidths[c]) {
                        maxWidths[c] = Math.min(48, len);
                    }
                }
            }
        }

        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        sb.append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">");
        sb.append("<sheetViews><sheetView workbookViewId=\"0\">")
          .append("<pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/>")
          .append("</sheetView></sheetViews>");

        if (colCount > 0) {
            sb.append("<cols>");
            for (int c = 0; c < colCount; c++) {
                sb.append("<col min=\"").append(c + 1).append("\" max=\"").append(c + 1)
                  .append("\" width=\"").append(maxWidths[c]).append("\" customWidth=\"1\"/>");
            }
            sb.append("</cols>");
        }

        sb.append("<sheetData>");

        // Linha 1: Cabeçalho
        sb.append("<row r=\"1\" ht=\"22\" customHeight=\"1\">");
        for (int c = 0; c < colCount; c++) {
            String ref = colName(c) + "1";
            sb.append("<c r=\"").append(ref).append("\" t=\"inlineStr\" s=\"1\"><is><t>")
              .append(xmlEscape(neutralizarFormula(headers.get(c))))
              .append("</t></is></c>");
        }
        sb.append("</row>");

        // Linhas de dados
        for (int r = 0; r < rows.size(); r++) {
            int rowNum = r + 2;
            List<Cell> row = rows.get(r);
            sb.append("<row r=\"").append(rowNum).append("\">");
            for (int c = 0; c < colCount; c++) {
                String ref = colName(c) + rowNum;
                Cell cell = c < row.size() && row.get(c) != null ? row.get(c) : Cell.text("");
                if (cell.type() == CellType.TEXT || cell.numericValue() == null) {
                    String txt = neutralizarFormula(cell.textValue() != null ? cell.textValue() : "");
                    sb.append("<c r=\"").append(ref).append("\" t=\"inlineStr\" s=\"0\"><is><t>")
                      .append(xmlEscape(txt))
                      .append("</t></is></c>");
                } else {
                    int styleIdx = switch (cell.type()) {
                        case CURRENCY -> 2;
                        case DECIMAL -> 3;
                        case INTEGER -> 4;
                        default -> 0;
                    };
                    String numStr = cell.type() == CellType.INTEGER
                            ? String.valueOf(cell.numericValue().longValue())
                            : cell.numericValue().toPlainString();
                    sb.append("<c r=\"").append(ref).append("\" s=\"").append(styleIdx)
                      .append("\"><v>").append(numStr).append("</v></c>");
                }
            }
            sb.append("</row>");
        }

        sb.append("</sheetData>");
        if (colCount > 0) {
            int lastRow = Math.max(1, rows.size() + 1);
            sb.append("<autoFilter ref=\"A1:").append(colName(colCount - 1)).append(lastRow).append("\"/>");
        }
        sb.append("</worksheet>");
        return sb.toString();
    }

    private static String colName(int index) {
        StringBuilder sb = new StringBuilder();
        int n = index;
        while (n >= 0) {
            sb.insert(0, (char) ('A' + (n % 26)));
            n = (n / 26) - 1;
        }
        return sb.toString();
    }

    private static String xmlEscape(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            if (ch < 0x20 && ch != '\t' && ch != '\n' && ch != '\r') {
                continue;
            }
            switch (ch) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append("&quot;");
                case '\'' -> sb.append("&apos;");
                default -> sb.append(ch);
            }
        }
        return sb.toString();
    }
}
