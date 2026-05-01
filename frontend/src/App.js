import { useEffect, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import "./App.css";

const socket = io("http://localhost:4000");

function App() {
  const [devices, setDevices] = useState([]);
  const [theme, setTheme] = useState("dark");
  const [toast, setToast] = useState(null);

  const fetchDevices = async () => {
    const res = await axios.get("http://localhost:4000/api/devices");
    setDevices(res.data);
  };

  const scan = async () => {
    await axios.get("http://localhost:4000/api/scan");
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    fetchDevices();

    socket.on("devicesUpdated", () => {
      fetchDevices();
      showToast("📡 Network Updated");
    });

    socket.on("alert", (data) => {
      showToast(`⚠️ ${data.name || data.ip} is ${data.status}`);
    });

    return () => {
      socket.off("devicesUpdated");
      socket.off("alert");
      socket.disconnect();
    };
  }, []);

  const online = devices.filter(d => d.status === "Online").length;
  const offline = devices.length - online;

  return (
    <div className={`app ${theme}`}>

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}

      {/* Sidebar */}
      <div className="sidebar">
        <h2>⚡ NetSys</h2>

        <button onClick={toggleTheme}>
          {theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode"}
        </button>

        <button onClick={scan}>🔍 Scan Network</button>
      </div>

      {/* Main */}
      <div className="main">
        <h1>Network Dashboard</h1>

        {/* Stats */}
        <div className="stats">
          <div className="stat">Total: {devices.length}</div>
          <div className="stat online">Online: {online}</div>
          <div className="stat offline">Offline: {offline}</div>
        </div>

        {/* Devices */}
        <div className="grid">
          {devices.map(d => (
            <div className={`card-device ${d.status}`} key={d.id}>
              <h3>{d.name || "Unknown Device"}</h3>

              <p>IP: {d.ip}</p>
              <p>MAC: {d.mac}</p>

              <span className={`badge ${d.status}`}>
                {d.status}
              </span>

              <p className="small">
                Last Seen:{" "}
                {d.last_seen
                  ? new Date(d.last_seen).toLocaleString()
                  : "N/A"}
              </p>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

export default App;