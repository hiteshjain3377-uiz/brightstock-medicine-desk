import * as XLSX from "xlsx";
import { toast } from "@/hooks/use-toast";

/** Tells the user what was exported and where the device saves it. */
const notifySaved = (fileName: string) => {
  toast({
    title: "Export saved",
    description: `${fileName} was saved to your device's Downloads folder (or the folder you chose in the save dialog). On Android, open the Files app > Downloads.`,
  });
};

export const exportSheetsToExcel = (
  sheets: Array<{
    name: string;
    data: Record<string, unknown>[];
    cols?: Array<{ wch: number }>;
  }>,
  fileName: string,
) => {
  const workbook = XLSX.utils.book_new();

  sheets.forEach(({ name, data, cols }) => {
    const worksheet = XLSX.utils.json_to_sheet(data);
    if (cols) {
      worksheet["!cols"] = cols;
    }
    XLSX.utils.book_append_sheet(workbook, worksheet, name);
  });

  XLSX.writeFile(workbook, fileName);
  notifySaved(fileName);
};

/** Escapes one CSV cell: quotes values with commas, quotes or line breaks. */
export const csvCell = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Builds CSV text from a header row and data rows. */
export const buildCsv = (headers: string[], rows: unknown[][]): string =>
  [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

/**
 * Downloads a real CSV file (UTF-8 with BOM so Excel shows symbols correctly).
 * Works the same online and in the Local plan because it only uses the data
 * already loaded on screen.
 */
export const downloadCsv = (baseName: string, headers: string[], rows: unknown[][]) => {
  const fileName = baseName.toLowerCase().endsWith(".csv") ? baseName : `${baseName}.csv`;
  const blob = new Blob(["﻿" + buildCsv(headers, rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  notifySaved(fileName);
};

/** Downloads an array of plain objects as CSV, using the union of their keys as headers. */
export const downloadCsvRecords = (baseName: string, records: Record<string, unknown>[]) => {
  const headers = Array.from(new Set(records.flatMap((record) => Object.keys(record))));
  downloadCsv(baseName, headers, records.map((record) => headers.map((header) => record[header])));
};
