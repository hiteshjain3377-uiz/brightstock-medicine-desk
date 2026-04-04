import * as XLSX from "xlsx";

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
};
