const express = require('express');
const router = express.Router();
const os = require('os');

function getLanIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

router.get('/', (req, res) => {
  res.json({ ip: getLanIp() });
});

module.exports = router;
