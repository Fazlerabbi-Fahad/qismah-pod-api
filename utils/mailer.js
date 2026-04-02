const nodemailer = require('nodemailer');

const transport = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
});

const wrap = (body) => `
  <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:28px;border:1px solid #eee;border-radius:14px">
    <div style="font-size:22px;font-weight:700;color:#f5c842;margin-bottom:18px">Qismah Hub</div>
    ${body}
    <hr style="margin:22px 0;border:none;border-top:1px solid #eee">
    <p style="font-size:11px;color:#aaa">Sent by Qismah POD Hub • Project #04 of 100 Sites</p>
  </div>`;

const sendMail = async (to, subject, html) => {
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) return;
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.MAIL_USER, to, subject, html: wrap(html) });
  } catch (e) { console.error('Mail error:', e.message); }
};

exports.sendUploadSuccess = (to, platform, data) =>
  sendMail(to, `✅ ${platform} upload successful — Qismah Hub`, `
    <h3 style="color:#3ddc84">Upload Successful</h3>
    <p><b>Platform:</b> ${platform}</p>
    <p><b>Title:</b> ${data.title || '—'}</p>
    ${data.link   ? `<p><b>Link:</b> <a href="${data.link}">${data.link}</a></p>` : ''}
    ${data.postId ? `<p><b>Post ID:</b> ${data.postId}</p>` : ''}
    <p><b>Executed at:</b> ${new Date().toUTCString()}</p>`);

exports.sendUploadFail = (to, platform, error) =>
  sendMail(to, `❌ ${platform} upload failed — Qismah Hub`, `
    <h3 style="color:#ff5f6d">Upload Failed</h3>
    <p><b>Platform:</b> ${platform}</p>
    <p><b>Error:</b> ${error}</p>
    <p><b>Time:</b> ${new Date().toUTCString()}</p>`);

exports.sendBatchSummary = (to, platform, count, batchId) =>
  sendMail(to, `📋 ${count} posts scheduled on ${platform} — Qismah Hub`, `
    <h3>Batch Scheduled</h3>
    <p><b>Platform:</b> ${platform}</p>
    <p><b>Posts queued:</b> ${count}</p>
    <p><b>Batch ID:</b> <code>${batchId}</code></p>
    <p>Posts will execute automatically at their scheduled times. You'll receive an email after each one.</p>`);
