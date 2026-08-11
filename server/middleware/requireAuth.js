export function requireAuth(req, res, next) {
  if (req.session?.adminLoggedIn === true) {
    return next();
  }
  return res.status(401).json({ success: false, message: '未登录或会话已过期' });
}

export function destroySession(req) {
  return new Promise((resolve, reject) => {
    if (!req.session) {
      resolve();
      return;
    }
    req.session.destroy((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}