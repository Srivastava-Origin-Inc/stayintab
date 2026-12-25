import type { Tool, Section } from '../../types.ts';

// Page copy: title, description, intro, steps, FAQ, related tools and frame settings.
export const tool: Tool = {
  slug: 'excel-to-csv', crate: 'sit-sheet', glyph: 'XLS→', hub: 'everyday', name: 'Excel to CSV', h1: 'Convert Excel to CSV',
  title: 'Excel to CSV Converter: XLSX, XLS and ODS Sheets, No Upload',
  description: 'Convert Excel (xlsx, xls) or OpenDocument sheets to CSV in your browser. Pick a sheet or get them all as a ZIP; comma, semicolon or tab.',
  blurb: 'Any sheet of an xlsx, xls or ods file to CSV.', frameHeight: 760,
  intro: 'Open an Excel workbook (.xlsx, .xlsm, .xlsb or the older .xls) or an OpenDocument spreadsheet (.ods), choose a sheet and download it as CSV, or download every sheet at once as a ZIP. Values come out as the spreadsheet shows them: 0.3 rather than 0.30000000000000004, whole numbers without a trailing .0, dates as 2026-12-20, and formulas as their last calculated result. Choose a comma, semicolon, tab or pipe separator. Spreadsheets hold payroll, customer lists and accounts, so the workbook is read inside your browser and never uploaded.',
  steps: ['Open or drop the spreadsheet. A sample workbook with two sheets is loaded to try.', 'Pick the sheet; the first rows are shown.', 'Choose the separator, and add a BOM if the CSV will be opened in Excel.', 'Download the CSV, copy it, or download all sheets as a ZIP.'],
  faq: [
    ['Are formulas kept?', 'CSV holds values only, so each formula cell becomes the result Excel last calculated and saved in the file. The formula itself is not included.'],
    ['Why do some numbers look different from the file?', 'They should look as Excel shows them, to 15 significant digits. A cell formatted as currency or a percentage gives its underlying value: 12% comes out as 0.12, and $1,200.00 as 1200.'],
    ['Which separator should I choose?', 'Comma for most systems. Semicolon if the CSV is for Excel in a country that writes decimals with a comma, such as France or Germany. Tab when values themselves contain commas and the receiving system accepts tab-separated text.'],
    ['Can it open password-protected workbooks?', 'No. Open the file in Excel, save a copy without the password, and convert that.'],
  ],
  related: ['csv-to-excel', 'csv-json', 'text-compare', 'compare-csv'],
};

// The Guide sections shown below the tool.
export const help: Section[] = [
  { h: 'What comes out for each kind of cell', p: ['Text is copied as written. Numbers are written the way a spreadsheet displays them, to 15 significant digits, without thousands separators or currency signs. Dates and times use ISO 8601 (2026-12-20 and 14:30:00), which every system can read without confusing day and month. TRUE and FALSE stay as words, and error cells keep their codes such as #DIV/0!. Merged cells give their value once, in the first cell of the merged area.'], list: ['Empty rows and columns before the data are kept, so cell positions match the sheet.', 'Hidden sheets are listed and marked, and can be converted too.', 'Chart sheets have no cells and are skipped.'] },
  { h: 'Opening the CSV again in Excel', p: ['Excel reads a CSV as the old Windows character set unless the file starts with a byte order mark (BOM), so accented letters and other alphabets turn into strange characters. Tick “Add a BOM” when the CSV is for Excel. Leave it off for databases, scripts and most other programs, which expect plain UTF-8.'] },
];
