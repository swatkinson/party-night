// QR code for a game's join URL. Usage in a game: ctx.router.get('/qr.png', qrRoute(ctx.publicUrl + '/'))
const QRCode = require('qrcode');

const qrPng = (text, { dark = '#111111', light = '#FFFFFF', width = 560 } = {}) =>
  QRCode.toBuffer(text, { width, margin: 1, color: { dark, light } });

const qrRoute = (text, colors) => {
  let cached;
  return async (_req, res) => {
    cached ||= await qrPng(text, colors);
    res.type('png').set('cache-control', 'no-cache').send(cached);
  };
};

module.exports = { qrPng, qrRoute };
