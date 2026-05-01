const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const find = require('local-devices');
const ping = require('net-ping');
const dns = require('dns').promises;
const http = require('http');
const { Server } = require('socket.io');
const db = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

// DB


// Server + Socket
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// 🧠 Device name
async function getDeviceName(ip) {
  try {
    const res = await dns.reverse(ip);
    return res[0];
  } catch {
    return null;
  }
}

// 📡 Scan network
async function scanNetwork() {
  const devices = await find();

  return devices.map(d => ({
    ip: d.ip,
    mac: d.mac,
    name: d.name
  }));
}

// 💾 Save devices
async function saveDevices(devices) {
  for (let d of devices) {

    let name = d.name;

    if (!name || name === '?') {
      name = await getDeviceName(d.ip);
    }

    if (!name) name = `Device-${d.ip}`;

    await db.query(`
      INSERT INTO devices (ip, mac, name)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE name=VALUES(name)
    `, [d.ip, d.mac, name]);
  }
}

// 🔔 ALERT SYSTEM
let lastState = {};

// 🔄 Check status + alerts
async function checkStatus() {
  const [devices] = await db.query('SELECT * FROM devices');
  const session = ping.createSession();

  for (let d of devices) {

    await new Promise(resolve => {

      session.pingHost(d.ip, async (err) => {

        const newStatus = err ? "Offline" : "Online";
        const oldStatus = lastState[d.ip];

        // 🔥 Detect change
        if (oldStatus && oldStatus !== newStatus) {
          io.emit("alert", {
            ip: d.ip,
            name: d.name,
            status: newStatus
          });
        }

        lastState[d.ip] = newStatus;

        await db.query(`
          UPDATE devices
          SET status=?, last_seen=NOW()
          WHERE id=?
        `, [newStatus, d.id]);

        resolve();
      });

    });

  }

  io.emit("devicesUpdated");
}

// 📡 Scan API
app.get('/api/scan', async (req, res) => {
  const devices = await scanNetwork();
  await saveDevices(devices);
  res.json({ devices });
});

// 📋 Devices API
app.get('/api/devices', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM devices');
  res.json(rows);
});

// 🚀 Start server
server.listen(4000, () => {
  console.log("🚀 Server running on http://localhost:4000");
});

// ⏱ jobs
setInterval(async () => {
  const devices = await scanNetwork();
  await saveDevices(devices);
}, 60000);

setInterval(checkStatus, 30000);