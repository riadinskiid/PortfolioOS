// Email service — works with any SMTP or falls back to console in dev mode
// Configure via .env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, APP_URL

const cfg = {
  host:   process.env.SMTP_HOST  || '',
  port:   parseInt(process.env.SMTP_PORT || '587'),
  user:   process.env.SMTP_USER  || '',
  pass:   process.env.SMTP_PASS  || '',
  from:   process.env.SMTP_FROM  || 'noreply@portfolio-os.local',
  appUrl: process.env.APP_URL    || 'http://localhost:5173',
};

async function send(to, subject, html) {
  if (!cfg.host) {
    // Dev mode: log to console instead of sending
    console.log('\n📧 EMAIL (dev — configure SMTP_HOST in .env to send real emails)');
    console.log(`  To:      ${to}`);
    console.log(`  Subject: ${subject}`);
    const link = html.match(/href="([^"]+)"/)?.[1];
    if (link) console.log(`  Link:    ${link}`);
    console.log('');
    return;
  }

  // Build raw SMTP message (RFC 5321) using Node built-ins only
  // No nodemailer, no external packages
  const { createConnection } = await import('node:net');
  const { createConnection: tlsConnect } = await import('node:tls');

  const boundary = `----=_Part_${Date.now()}`;
  const msg = [
    `MIME-Version: 1.0`,
    `From: ${cfg.from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `Content-Type: text/html; charset=UTF-8`,
    `Content-Transfer-Encoding: 7bit`,
    ``,
    html.replace(/\n/g, '\r\n'),
  ].join('\r\n');

  await new Promise((resolve, reject) => {
    const useSSL = cfg.port === 465;
    const rejectUnauthorized = process.env.SMTP_REJECT_UNAUTHORIZED !== 'false';
    const conn = useSSL
      ? tlsConnect(cfg.port, cfg.host, { rejectUnauthorized })
      : createConnection(cfg.port, cfg.host);

    let buf = '';
    const cmd = (c) => conn.write(c + '\r\n');
    const wait = (code) => new Promise((res, rej) => {
      const check = (data) => {
        buf += data.toString();
        const lines = buf.split('\r\n');
        for (const l of lines) {
          if (l.startsWith(String(code))) { buf = ''; res(l); return; }
          if (l.match(/^[45]\d\d\s/)) { buf = ''; rej(new Error(l)); return; }
        }
      };
      conn.once('data', check);
    });

    (async () => {
      try {
        await wait(220);
        cmd(`EHLO portfolio-os`); await wait(250);
        if (!useSSL) {
          cmd(`STARTTLS`); await wait(220);
        }
        cmd(`AUTH LOGIN`); await wait(334);
        cmd(Buffer.from(cfg.user).toString('base64')); await wait(334);
        cmd(Buffer.from(cfg.pass).toString('base64')); await wait(235);
        cmd(`MAIL FROM:<${cfg.from}>`); await wait(250);
        cmd(`RCPT TO:<${to}>`);        await wait(250);
        cmd(`DATA`);                   await wait(354);
        conn.write(msg + '\r\n.\r\n'); await wait(250);
        cmd(`QUIT`);
        conn.end();
        resolve();
      } catch(e) { conn.destroy(); reject(e); }
    })();

    conn.on('error', reject);
  }).catch(e => {
    console.error(`SMTP delivery failed to ${to}:`, e.message);
    // Don't throw — email failure shouldn't break registration
  });
}

export async function sendVerifyEmail(to, token) {
  const url = `${cfg.appUrl}/verify-email?token=${token}`;
  await send(to, 'Подтвердите email — Portfolio OS', `
<div style="font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;background:#1a1d27;border:1px solid #2e3350;border-radius:16px;padding:36px">
  <div style="font-size:22px;font-weight:700;color:#818cf8;margin-bottom:8px">Portfolio<span style="color:#64748b;font-weight:400">OS</span></div>
  <p style="color:#e2e8f0;font-size:15px;margin:20px 0 28px">Для активации вашего аккаунта перейдите по кнопке ниже:</p>
  <a href="${url}" style="display:inline-block;background:#6366f1;color:#fff;padding:13px 32px;border-radius:9px;text-decoration:none;font-weight:600;font-size:14px">Подтвердить email</a>
  <p style="color:#64748b;font-size:12px;margin-top:28px;line-height:1.6">Ссылка действительна <strong>24 часа</strong>.<br>Если вы не регистрировались — проигнорируйте это письмо.</p>
</div>`);
}

export async function sendPasswordReset(to, token) {
  const url = `${cfg.appUrl}/reset-password?token=${token}`;
  await send(to, 'Сброс пароля — Portfolio OS', `
<div style="font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;background:#1a1d27;border:1px solid #2e3350;border-radius:16px;padding:36px">
  <div style="font-size:22px;font-weight:700;color:#818cf8;margin-bottom:8px">Portfolio<span style="color:#64748b;font-weight:400">OS</span></div>
  <p style="color:#e2e8f0;font-size:15px;margin:20px 0 28px">Запрос на сброс пароля для вашего аккаунта:</p>
  <a href="${url}" style="display:inline-block;background:#6366f1;color:#fff;padding:13px 32px;border-radius:9px;text-decoration:none;font-weight:600;font-size:14px">Сбросить пароль</a>
  <p style="color:#64748b;font-size:12px;margin-top:28px;line-height:1.6">Ссылка действительна <strong>1 час</strong>.<br>Если вы не запрашивали сброс — проигнорируйте.</p>
</div>`);
}
