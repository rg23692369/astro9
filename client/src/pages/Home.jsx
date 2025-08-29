import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../lib/api";
import { getUser, isAuthed, logout } from "../lib/auth";
import VoiceAssistant from "../components/VoiceAssistant";

export default function Home() {
  const [astrologers, setAstrologers] = useState([]);
  const [wallet, setWallet] = useState(0);
  const [loading, setLoading] = useState(true);
  const nav = useNavigate();
  const user = getUser();

  useEffect(() => {
    let mounted = true;

    // Fetch astrologers; keep only online
    api
      .get("/astrologers")
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setAstrologers(list.filter((a) => a?.isOnline));
      })
      .catch((err) => {
        console.error(
          "Astrologers fetch error:",
          err?.response?.data || err.message
        );
        if (mounted) setAstrologers([]);
      })
      .finally(() => mounted && setLoading(false));

    // Fetch wallet if logged in
    if (isAuthed()) {
      api
        .get("/wallet/me")
        .then((res) => setWallet(Number(res?.data?.balance) || 0))
        .catch(() => setWallet(0));
    }

    return () => {
      mounted = false;
    };
  }, []);

  const handleConnect = async (astro) => {
    if (!isAuthed()) {
      alert("Please login to connect with an astrologer.");
      nav("/login");
      return;
    }

    if (!astro?.isOnline) {
      alert(`${astro?.displayName || "Astrologer"} is offline right now.`);
      return;
    }

    // Free (₹0/min) – connect directly
    if (Number(astro?.perMinuteRate) === 0) {
      alert(`Connecting free session with ${astro.displayName}...`);
      // TODO: start WebRTC free session here
      return;
    }

    // Paid session
    const perMin = Number(astro?.perMinuteRate) || 0;
    if (wallet >= perMin) {
      try {
        const res = await api.post("/bookings", {
          astrologerId: astro._id,
          type: "call",
          minutes: 1, // charge first minute upfront
        });

        if (res?.data) {
          alert(`Starting paid session with ${astro.displayName}`);
          setWallet((prev) => Math.max(0, prev - perMin));
          // TODO: start call session (WebRTC + session timer)
        }
      } catch (err) {
        console.error("Booking error:", err?.response?.data || err.message);
        alert("Failed to create booking. Please try again.");
      }
    } else {
      if (window.confirm("Not enough balance. Add money to wallet?")) {
        nav("/wallet");
      }
    }
  };

  const handleNotify = (astroId) => {
    // TODO: Implement notification request
    alert("You will be notified when astrologer is free.");
  };

  return (
    <div className="container">
      <header>
        <h2>🔯 Astrotalk</h2>
        <div>
          {isAuthed() ? (
            <>
              <span style={{ marginRight: 12 }}>
                Hi, {user?.username} ({user?.role})
              </span>
              <span className="wallet">💰 Wallet: ₹{wallet}</span>
              <button
                className="btn"
                style={{ marginLeft: 8 }}
                onClick={() => {
                  if (user?.role === "astrologer") nav("/dashboard/astrologer");
                  else nav("/dashboard/user");
                }}
              >
                Dashboard
              </button>
              <button
                className="btn"
                style={{ marginLeft: 8 }}
                onClick={() => logout(nav)}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn">
                Login
              </Link>
              <Link
                to="/signup"
                className="btn secondary"
                style={{ marginLeft: 8 }}
              >
                Signup
              </Link>
            </>
          )}
        </div>
      </header>

      <div className="card">
        <h3>Available Astrologers</h3>

        {loading && <p>Loading astrologers…</p>}

        {!loading && astrologers.length === 0 && (
          <p>No astrologers are online right now.</p>
        )}

        <div className="astro-list">
          {astrologers.map((astro) => (
            <div
              className="card"
              key={astro._id}
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <h4 style={{ margin: 0 }}>
                {astro.displayName}{" "}
                {!astro.approved && (
                  <span style={{ fontSize: 12, color: "#d97706" }}>
                    (under observation)
                  </span>
                )}
              </h4>
              <div style={{ fontSize: 12, opacity: 0.8 }}>
                {(astro.expertise || []).join(", ")}
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <span>Call ₹{astro.perMinuteCallRate}/min</span>
                <span>Chat ₹{astro.perMinuteChatRate}/min</span>
              </div>
              <div>
                <span
                  style={{
                    fontWeight: "bold",
                    color: astro.isOnline
                      ? astro.isBusy
                        ? "#d97706"
                        : "#16a34a"
                      : "#6b7280",
                  }}
                >
                  {astro.isOnline
                    ? astro.isBusy
                      ? "Busy"
                      : "Online"
                    : "Offline"}
                </span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn"
                  disabled={!astro.isOnline || astro.isBusy}
                  title={
                    !astro.isOnline
                      ? "Astrologer is offline"
                      : astro.isBusy
                      ? "Currently busy"
                      : "Connect now"
                  }
                  onClick={() => handleConnect(astro)}
                >
                  {astro.perMinuteCallRate === 0 ? "Free Call" : "Connect"}
                </button>
                {astro.isBusy && (
                  <button className="btn" onClick={() => handleNotify(astro._id)}>
                    Notify me
                  </button>
                )}
                <button
                  className="btn"
                  onClick={() => nav("/dashboard/user")}
                >
                  Book
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Floating AI Voice Assistant */}
      <VoiceAssistant />
    </div>
  );
}
