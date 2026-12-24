// Picks the LAN address for local development, so phones on the same Wi-Fi can scan the QR code.
// In production PUBLIC_URL is set and this isn't used.
const os = require('os');

function lanIp() {
  const c = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      let score = a.address.startsWith('192.168.') ? 3 : a.address.startsWith('10.') ? 2 : /^172\.(1[6-9]|2\d|3[01])\./.test(a.address) ? 1 : 0;
      if (/^(docker|br-|veth|virbr|tailscale|zt|utun|vEthernet|wsl)/i.test(name)) score -= 5;
      c.push({ address: a.address, score });
    }
  }
  c.sort((a, b) => b.score - a.score);
  return c[0]?.address || 'localhost';
}

const lanUrl = (port) => `http://${process.env.HOST_IP || lanIp()}${port === 80 ? '' : ':' + port}`;

module.exports = { lanIp, lanUrl };
