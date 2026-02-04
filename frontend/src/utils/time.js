const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

// Parse timestamps stored as Vietnam local time (e.g., '2025-12-20 16:07:00')
// into Date objects by converting to UTC with +7 offset.
const VN_DATE_TIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/**
 * Chuẩn hóa chuỗi thời gian ISO thành chuỗi thời gian địa phương.
 * @param {string} text - Chuỗi thời gian ISO cần chuẩn hóa.
 * @returns {string|null} Chuỗi thời gian địa phương hoặc null nếu không hợp lệ.
 */
const normalizeIsoToLocalText = (text) => {
  const trimmed = text.trim();
  const noFrac = trimmed.split('.')[0];
  const withoutZone = noFrac
    .replace(/[zZ]$/, '')
    .replace(/[+-]\d{2}:?\d{2}$/, '')
    .replace('T', ' ')
    .trim();
  return withoutZone || null;
};

/**
 * Phân tích chuỗi thời gian Việt Nam thành đối tượng Date.
 * @param {string} text - Chuỗi thời gian theo định dạng Việt Nam.
 * @returns {Date|null} Đối tượng Date hoặc null nếu không hợp lệ.
 */
const parseVietnamDateTimeString = (text) => {
  const match = text.match(VN_DATE_TIME_REGEX);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4] || 0);
  const minute = Number(match[5] || 0);
  const second = Number(match[6] || 0);
  return new Date(year, month - 1, day, hour, minute, second);
};

/**
 * Định dạng chuỗi thời gian Việt Nam.
 * @param {string} value - Giá trị thời gian cần định dạng.
 * @param {boolean} includeTime - Có bao gồm thời gian hay không.
 * @returns {string|null} Chuỗi thời gian đã định dạng hoặc null nếu không hợp lệ.
 */
const formatVietnamLocalString = (value, includeTime = true) => {
  if (typeof value !== 'string') return null;
  const normalized = normalizeIsoToLocalText(value) || value.trim();
  const match = normalized.match(VN_DATE_TIME_REGEX);
  if (!match) return null;
  const year = match[1];
  const month = match[2];
  const day = match[3];
  const hour = match[4] || '00';
  const minute = match[5] || '00';
  const second = match[6] || '00';
  const datePart = `${day}/${month}/${year}`;
  return includeTime ? `${datePart} ${hour}:${minute}:${second}` : datePart;
};

/**
 * Chuyển đổi giá trị thành đối tượng Date.
 * @param {*} value - Giá trị cần chuyển đổi (Date, number, string).
 * @returns {Date|null} Đối tượng Date hoặc null nếu không hợp lệ.
 */
const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  const hasTimezone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed);
  if (!hasTimezone) {
    const vnDate = parseVietnamDateTimeString(trimmed);
    if (vnDate) return vnDate;
  }

  const normalized = normalizeIsoToLocalText(trimmed);
  if (normalized) {
    const vnDate = parseVietnamDateTimeString(normalized);
    if (vnDate) return vnDate;
  }

  const withT = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  const date = new Date(withT);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Định dạng giá trị thời gian thành chuỗi ngày tháng Việt Nam.
 * @param {*} value - Giá trị thời gian cần định dạng.
 * @param {Object} options - Tùy chọn định dạng.
 * @returns {string} Chuỗi ngày tháng đã định dạng.
 */
export const formatVietnamDate = (value, options = {}) => {
  const localString = formatVietnamLocalString(value, false);
  if (localString) return localString;
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    ...options,
  });
};

/**
 * Định dạng giá trị thời gian thành chuỗi ngày giờ Việt Nam.
 * @param {*} value - Giá trị thời gian cần định dạng.
 * @param {Object} options - Tùy chọn định dạng.
 * @returns {string} Chuỗi ngày giờ đã định dạng.
 */
export const formatVietnamDateTime = (value, options = {}) => {
  if (typeof value === 'string') {
    const normalized = normalizeIsoToLocalText(value) || value.trim();
    const match = normalized.match(VN_DATE_TIME_REGEX);
    if (match) {
      const year = match[1];
      const month = match[2];
      const day = match[3];
      const hour = match[4] || '00';
      const minute = match[5] || '00';
      const second = match[6] || '00';
      return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
    }
  }
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleString('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    ...options,
  });
};

/**
 * Phân tích giá trị thời gian thành đối tượng Date (alias của toDate).
 * @param {*} value - Giá trị cần phân tích.
 * @returns {Date|null} Đối tượng Date hoặc null nếu không hợp lệ.
 */
export const parseTimestamp = toDate;
