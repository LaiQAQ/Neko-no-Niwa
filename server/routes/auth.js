import express from 'express';
import {
  getAdmin,
  verifyPassword,
  changePassword,
  changeUsername,
  createBackup,
  getBackupList,
  restoreBackup,
  deleteBackup,
  resetData,
  isDefaultAdminPassword,
} from '../database.js';
import { requireAuth, destroySession } from '../middleware/requireAuth.js';
import { loginRateLimit } from '../middleware/rateLimit.js';
import {
  asyncHandler,
  HttpError,
  asString,
  validatePassword,
  validateUsername,
} from '../utils/validate.js';

const router = express.Router();

router.post('/login', loginRateLimit, asyncHandler(async (req, res) => {
  const username = asString(req.body?.username, { field: '用户名', required: true, max: 64 });
  const password = asString(req.body?.password, {
    field: '密码',
    required: true,
    min: 1,
    max: 128,
    trim: false,
  });

  const admin = getAdmin();
  const ok = admin && username === admin.username && verifyPassword(password);

  if (!ok) {
    throw new HttpError(401, '用户名或密码错误');
  }

  req.session.adminLoggedIn = true;
  req.session.adminUsername = admin.username;

  await new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });

  res.json({
    success: true,
    mustChangePassword: isDefaultAdminPassword(password),
  });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  await destroySession(req);
  res.clearCookie('neko.sid');
  res.json({ success: true });
}));

router.get('/check', (req, res) => {
  const loggedIn = req.session?.adminLoggedIn === true;
  res.json({
    loggedIn,
    username: loggedIn ? req.session.adminUsername || getAdmin()?.username || null : null,
  });
});

router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const currentPassword = asString(req.body?.current_password, {
    field: '当前密码',
    required: true,
    min: 1,
    max: 128,
    trim: false,
  });
  const newPassword = validatePassword(req.body?.new_password, { field: '新密码' });
  const newUsernameRaw = req.body?.new_username;

  if (!verifyPassword(currentPassword)) {
    throw new HttpError(400, '当前密码错误');
  }

  if (currentPassword === newPassword) {
    throw new HttpError(400, '新密码不能与当前密码相同');
  }

  changePassword(newPassword);

  if (newUsernameRaw !== undefined && newUsernameRaw !== null && String(newUsernameRaw).trim() !== '') {
    const newUsername = validateUsername(newUsernameRaw);
    changeUsername(newUsername);
  }

  await destroySession(req);
  res.clearCookie('neko.sid');
  res.json({ success: true, message: '修改成功，请重新登录' });
}));

router.get('/backups', requireAuth, (_req, res) => {
  res.json({ success: true, backups: getBackupList() });
});

router.post('/backup', requireAuth, (_req, res) => {
  const filename = createBackup();
  res.json({ success: true, filename });
});

router.post('/restore-backup', requireAuth, asyncHandler(async (req, res) => {
  const filename = asString(req.body?.filename, { field: '备份文件名', required: true, max: 128 });
  const success = restoreBackup(filename);
  if (!success) {
    throw new HttpError(404, '备份不存在或恢复失败');
  }
  res.json({ success: true });
}));

router.post('/delete-backup', requireAuth, asyncHandler(async (req, res) => {
  const filename = asString(req.body?.filename, { field: '备份文件名', required: true, max: 128 });
  const success = deleteBackup(filename);
  if (!success) {
    throw new HttpError(404, '备份不存在或删除失败');
  }
  res.json({ success: true });
}));

router.post('/reset', requireAuth, asyncHandler(async (req, res) => {
  const password = asString(req.body?.password, {
    field: '密码',
    required: true,
    min: 1,
    max: 128,
    trim: false,
  });
  if (!verifyPassword(password)) {
    throw new HttpError(403, '密码验证失败');
  }

  const data = resetData();
  res.json({ success: true, data });
}));

export default router;
