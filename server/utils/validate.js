import config from '../config.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

export function asString(value, { field, required = false, min = 0, max = 500, trim = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `${field || '字段'}不能为空`);
    return '';
  }
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field || '字段'}格式无效`);
  }
  const result = trim ? value.trim() : value;
  if (required && !result) {
    throw new HttpError(400, `${field || '字段'}不能为空`);
  }
  if (result.length < min) {
    throw new HttpError(400, `${field || '字段'}长度不能少于${min}个字符`);
  }
  if (result.length > max) {
    throw new HttpError(400, `${field || '字段'}长度不能超过${max}个字符`);
  }
  return result;
}

export function asOptionalString(value, options = {}) {
  if (value === undefined || value === null || value === '') return '';
  return asString(value, { ...options, required: false });
}

export function validateHttpUrl(value, { field = '链接', allowHash = false } = {}) {
  const href = asString(value, { field, required: true, max: 2048 });
  if (allowHash && href === '#') return href;

  let url;
  try {
    url = new URL(href);
  } catch {
    throw new HttpError(400, `${field}不是有效的 URL`);
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new HttpError(400, `${field}仅支持 http/https`);
  }
  return href;
}

export function validatePassword(password, { field = '密码' } = {}) {
  const value = asString(password, {
    field,
    required: true,
    min: config.admin.minPasswordLength,
    max: 128,
    trim: false,
  });

  if (/\s/.test(value)) {
    throw new HttpError(400, `${field}不能包含空格`);
  }
  return value;
}

export function validateUsername(username) {
  const value = asString(username, { field: '用户名', required: true, min: 3, max: 32 });
  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5-]+$/.test(value)) {
    throw new HttpError(400, '用户名仅支持中文、字母、数字、下划线和连字符');
  }
  return value;
}

export function validateFriendApplication(body = {}) {
  return {
    name: asString(body.name, { field: '网站名称', required: true, min: 1, max: 60 }),
    desc: asString(body.desc, { field: '网站描述', required: true, min: 1, max: 200 }),
    href: validateHttpUrl(body.href, { field: '网站链接' }),
    avatar_emoji: asOptionalString(body.avatar_emoji, { field: '头像表情', max: 16 }) || '🐾',
    avatar_color: asOptionalString(body.avatar_color, { field: '头像颜色', max: 32 }) || '#faeef1',
    contact: asString(body.contact, { field: '联系方式', required: true, min: 2, max: 120 }),
  };
}

export function validateSitePayload(data) {
  if (!data || typeof data !== 'object') {
    throw new HttpError(400, '无效的数据格式');
  }
  if (!data.basic || typeof data.basic !== 'object') {
    throw new HttpError(400, '缺少 basic 数据');
  }

  const ensureArray = (key) => {
    if (!Array.isArray(data[key])) {
      throw new HttpError(400, `${key} 必须是数组`);
    }
  };

  ['tags', 'socials', 'aboutBoxes', 'diary', 'playlist', 'friends', 'friend_applications'].forEach(ensureArray);

  if (data.sectionVisibility != null && typeof data.sectionVisibility !== 'object') {
    throw new HttpError(400, 'sectionVisibility 格式无效');
  }

  return data;
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}