const XLSX = require('xlsx');

const HEADER_ALIASES = {
  name: 'name',
  'student name': 'name',
  'name of student': 'name',
  student: 'name',
  class: 'className',
  'class name': 'className',
  classname: 'className',
  grade: 'className',
  std: 'className',
  pen: 'penNo',
  'pen no': 'penNo',
  'pen number': 'penNo',
  penno: 'penNo',
  roll: 'rollNo',
  'roll no': 'rollNo',
  'roll number': 'rollNo',
  rollno: 'rollNo',
  father: 'fatherName',
  'father name': 'fatherName',
  'fathers name': 'fatherName',
  fathername: 'fatherName',
  mother: 'motherName',
  'mother name': 'motherName',
  'mothers name': 'motherName',
  mothername: 'motherName',
  dob: 'dob',
  'date of birth': 'dob',
  dateofbirth: 'dob',
  'birth date': 'dob',
  birthdate: 'dob',
  contact: 'contact',
  'contact no': 'contact',
  'contact number': 'contact',
  phone: 'contact',
  'phone no': 'contact',
  'phone number': 'contact',
  mobile: 'contact',
  'mobile no': 'contact',
  'mobile number': 'contact',
  address: 'address',
  'residential address': 'address',
  photo: 'photo',
  'photo url': 'photo',
  'photo link': 'photo',
  image: 'photo',
  'image url': 'photo',
  'image link': 'photo',
  'id card image': 'photo',
};

const STUDENT_FIELDS = [
  'name', 'className', 'penNo', 'rollNo', 'fatherName',
  'motherName', 'dob', 'contact', 'address', 'photo',
];

const MONTHS = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const pad2 = n => String(n).padStart(2, '0');

function isValidCalendarDate(day, month, year) {
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function expandYear(rawYear) {
  const num = Number(rawYear);
  if (String(rawYear).length === 4) return num;
  if (String(rawYear).length === 2) {
    const currentYY = new Date().getFullYear() % 100;
    return num <= currentYY + 1 ? 2000 + num : 1900 + num;
  }
  return num;
}

function formatDateParts(day, month, year) {
  return isValidCalendarDate(day, month, year) ? `${pad2(day)}/${pad2(month)}/${year}` : null;
}

/**
 * Normalizes DOB from Excel serial numbers, Date objects, dd/mm/yyyy, dd-mm-yyyy,
 * dd.mm.yyyy, yyyy-mm-dd, or month-name strings into DD/MM/YYYY.
 */
function normaliseDob(value) {
  if (value == null) return '';

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatDateParts(value.getDate(), value.getMonth() + 1, value.getFullYear()) || '';
  }

  const str = String(value).trim();
  if (!str) return '';

  // Excel serial number (e.g. 41863). Range > 3000 avoids 4-digit years like "2014".
  if (typeof value === 'number' || /^\d+(\.\d+)?$/.test(str)) {
    const num = Number(value);
    if (num > 3000 && num < 80000) {
      const parsed = XLSX.SSF.parse_date_code(num);
      const formatted = parsed ? formatDateParts(parsed.d, parsed.m, parsed.y) : null;
      if (formatted) return formatted;
    }
    if (/^\d{8}$/.test(str)) {
      const yFirst = Number(str.slice(0, 4));
      if (yFirst >= 1900 && yFirst <= 2100) {
        const iso = formatDateParts(Number(str.slice(6, 8)), Number(str.slice(4, 6)), yFirst);
        if (iso) return iso;
      }
      const dmy = formatDateParts(Number(str.slice(0, 2)), Number(str.slice(2, 4)), Number(str.slice(4, 8)));
      if (dmy) return dmy;
    }
    return str;
  }

  // Year-first: YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD (including ISO timestamps)
  const ymd = str.match(/^(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?:[T\s].*)?$/);
  if (ymd) {
    const formatted = formatDateParts(Number(ymd[3]), Number(ymd[2]), Number(ymd[1]));
    if (formatted) return formatted;
  }

  // Day-first (or unambiguous MM/DD/YYYY): dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy, dd / mm / yyyy
  const dmy = str.match(/^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})$/);
  if (dmy) {
    const p1 = Number(dmy[1]);
    const p2 = Number(dmy[2]);
    const year = expandYear(dmy[3]);
    const day = p2 > 12 && p1 <= 12 ? p2 : p1;
    const month = p2 > 12 && p1 <= 12 ? p1 : p2;
    const formatted = formatDateParts(day, month, year);
    if (formatted) return formatted;
  }

  // Day Month Year: "12 Aug 2014", "12-August-2014"
  const dMonY = str.match(/^(\d{1,2})\s*[-/.\s]\s*([a-zA-Z]{3,9})\s*[-/.,\s]\s*(\d{2,4})$/);
  if (dMonY) {
    const month = MONTHS[dMonY[2].toLowerCase()];
    const formatted = month ? formatDateParts(Number(dMonY[1]), month, expandYear(dMonY[3])) : null;
    if (formatted) return formatted;
  }

  // Month Day, Year: "Aug 12, 2014"
  const monDY = str.match(/^([a-zA-Z]{3,9})\s+(\d{1,2})(?:,|\s)+\s*(\d{2,4})$/);
  if (monDY) {
    const month = MONTHS[monDY[1].toLowerCase()];
    const formatted = month ? formatDateParts(Number(monDY[2]), month, expandYear(monDY[3])) : null;
    if (formatted) return formatted;
  }

  return str;
}

function normalizeHeaderKey(rawHeader) {
  return String(rawHeader || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/['’.]/g, '')
    .replace(/[_/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function resolveFieldAlias(rawHeader) {
  const header = String(rawHeader || '').trim();
  if (!header || /^__EMPTY(_\d+)?$/i.test(header)) return null;
  return HEADER_ALIASES[normalizeHeaderKey(header)] || null;
}

function normaliseDriveImageUrl(value) {
  const url = String(value || '').trim();
  if (!url) return '';
  const match =
    url.match(/drive\.google\.com\/file\/d\/([^/]+)/i) ||
    (/drive\.google\.com/i.test(url) && url.match(/[?&]id=([^&]+)/i)) ||
    url.match(/drive\.usercontent\.google\.com\/download\?id=([^&]+)/i);
  return match ? `https://drive.google.com/uc?export=view&id=${match[1]}` : url;
}

function formatCellValue(field, value) {
  if (field === 'photo') return normaliseDriveImageUrl(value);
  if (field === 'dob') return normaliseDob(value);
  return value == null ? '' : String(value).trim();
}

function hasStudentData(record) {
  return STUDENT_FIELDS.some(field => Boolean(record[field] && String(record[field]).trim()));
}

function normalizeRows(rows) {
  return (rows || [])
    .map(row =>
      Object.entries(row || {}).reduce((data, [key, value]) => {
        const field = resolveFieldAlias(key);
        if (!field) return data;
        data[field] = formatCellValue(field, value);
        return data;
      }, {})
    )
    .filter(hasStudentData);
}

function findHeaderRowIndex(nonEmptyRows) {
  let bestIndex = 0;
  let bestScore = -1;
  const limit = Math.min(nonEmptyRows.length, 5);
  for (let i = 0; i < limit; i += 1) {
    const score = nonEmptyRows[i].reduce((count, cell) => (resolveFieldAlias(cell) ? count + 1 : count), 0);
    if (score >= 2 && score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function parseWorksheet(sheet) {
  if (!sheet) return [];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });
  const nonEmptyRows = matrix.filter(
    row => Array.isArray(row) && row.some(cell => cell != null && String(cell).trim() !== '')
  );
  if (!nonEmptyRows.length) return [];

  const headerIndex = findHeaderRowIndex(nonEmptyRows);
  const headerRow = nonEmptyRows[headerIndex];
  const columnMap = [];
  const seenFields = new Set();

  headerRow.forEach((cell, colIndex) => {
    const field = resolveFieldAlias(cell);
    if (!field || seenFields.has(field)) return;
    seenFields.add(field);
    columnMap.push({ colIndex, field });
  });

  if (!columnMap.length) return [];

  return nonEmptyRows
    .slice(headerIndex + 1)
    .map(row =>
      columnMap.reduce((record, { colIndex, field }) => {
        record[field] = formatCellValue(field, row[colIndex]);
        return record;
      }, {})
    )
    .filter(hasStudentData);
}

module.exports = {
  HEADER_ALIASES,
  normaliseDob,
  normaliseDriveImageUrl,
  normalizeRows,
  parseWorksheet,
};
