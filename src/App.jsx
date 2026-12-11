import { useCallback, useEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import Hero from "./components/Hero.jsx";
import Steps from "./components/Steps.jsx";
import MapSection from "./components/MapSection.jsx";
import PostsSection from "./components/PostsSection.jsx";
import EventsSection from "./components/EventsSection.jsx";
import SafetySection from "./components/SafetySection.jsx";
import Reasons from "./components/Reasons.jsx";
import Footer from "./components/Footer.jsx";
import Modal from "./components/Modal.jsx";
import AuthModal from "./components/AuthModal.jsx";
import PostForm from "./components/PostForm.jsx";
import EventForm from "./components/EventForm.jsx";
import ReportModal from "./components/ReportModal.jsx";
import MessagesPage from "./components/MessagesPage.jsx";
import ProfilePage from "./components/ProfilePage.jsx";
import AdminPage from "./components/AdminPage.jsx";
import { api } from "./api.js";
import { useAuth } from "./context/AuthContext.jsx";
import { useToast } from "./context/ToastContext.jsx";
import useNeighborhood from "./hooks/useNeighborhood.js";
import useWeather from "./hooks/useWeather.js";
import useHashRoute, { navigate } from "./hooks/useHashRoute.js";
import { DEFAULT_LOC } from "./data/constants.js";

const UNREAD_POLL_MS = 15000;

export default function App() {
  const toast = useToast();
  const { user, ready, logout, verifyEmail, setUser } = useAuth();
  const route = useHashRoute();

  const [posts, setPosts] = useState([]);
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({ members: 0, helped: 0, events: 0 });
  const [unread, setUnread] = useState(0);
  // modal: { kind: "auth" | "post" | "event" | "report", ... }
  const [modal, setModal] = useState(null);
  const [verificationResult, setVerificationResult] = useState({ token: "", status: "loading" });
  const verificationToken = useRef("");

  const [loc, locate] = useNeighborhood();
  const center = loc.coords || DEFAULT_LOC;
  const located = loc.status === "ready";
  const weather = useWeather(center);

  useEffect(() => {
    if (route.page !== "verify" || !route.token || verificationToken.current === route.token) return;
    verificationToken.current = route.token;
    setVerificationResult({ token: route.token, status: "loading" });
    verifyEmail(route.token)
      .then((result) => {
        if (result.user) setUser(result.user);
        setVerificationResult({ token: route.token, status: result.alreadyVerified ? "already" : "success" });
      })
      .catch((err) => setVerificationResult({ token: route.token, status: "error", message: err.message }));
  }, [route, setUser, verifyEmail]);

  /* ---------- data loading ---------- */
  const fail = useCallback((err) => toast(err.message), [toast]);
  const loadPosts = useCallback(() => api.get("/api/posts").then((d) => setPosts(d.posts)).catch(fail), [fail]);
  const loadEvents = useCallback(() => api.get("/api/events").then((d) => setEvents(d.events)).catch(fail), [fail]);
  const loadStats = useCallback(() => api.get("/api/stats").then(setStats).catch(() => {}), []);
  const loadUnread = useCallback(() => {
    if (!user) return setUnread(0);
    return api.get("/api/messages/unread").then((d) => setUnread(d.count)).catch(() => {});
  }, [user]);

  // Reload when the logged-in user changes ("supported by me", "joined", etc. depend on it)
  useEffect(() => {
    if (!ready) return;
    loadPosts();
    loadEvents();
    loadStats();
  }, [ready, user?.id, loadPosts, loadEvents, loadStats]);

  useEffect(() => {
    loadUnread();
    if (!user) return;
    const timer = setInterval(loadUnread, UNREAD_POLL_MS);
    return () => clearInterval(timer);
  }, [user, loadUnread]);

  // Scroll to "#posts"-style anchors after coming back from another page
  useEffect(() => {
    if (route.page === "home" && route.anchor) {
      requestAnimationFrame(() => document.getElementById(route.anchor)?.scrollIntoView({ behavior: "smooth" }));
    } else if (route.page !== "home") {
      window.scrollTo(0, 0);
    }
  }, [route]);

  /* ---------- helpers ---------- */
  const openAuth = (mode = "login") => setModal({ kind: "auth", mode });
  const closeModal = useCallback(() => setModal(null), []);

  // Runs fn only when logged in, otherwise opens the login dialog
  const requireLogin = (fn) => (...args) => {
    if (user) return fn(...args);
    toast("Please log in or sign up first.");
    openAuth("login");
  };

  const replacePost = (post) => setPosts((list) => list.map((p) => (p.id === post.id ? post : p)));
  const replaceEvent = (ev) => setEvents((list) => list.map((e) => (e.id === ev.id ? ev : e)));
  const run = (promise) => promise.catch(fail);

  /* ---------- actions ---------- */
  const handleLocate = () => {
    locate();
    if (route.page !== "home") navigate("#neighborhood");
    else document.getElementById("neighborhood")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLogout = async () => {
    await logout();
    toast("You're logged out. See you soon! 👋");
    if (route.page === "messages") navigate("#");
  };

  const postActions = {
    onHelp: requireLogin((post) =>
      run(
        api.post(`/api/posts/${post.id}/help`).then((d) => {
          replacePost(d.post);
          if (d.post.helper?.id === user.id) {
            toast(`Thank you! Send ${post.author.name.split(" ")[0]} a message to arrange the details 💚`);
            navigate(`#/messages/${post.author.id}`);
          } else {
            toast("You're no longer helping with this.");
          }
        })
      )
    ),
    onSupport: requireLogin((post) => run(api.post(`/api/posts/${post.id}/support`).then((d) => replacePost(d.post)))),
    onResolve: (post) =>
      run(
        api.patch(`/api/posts/${post.id}`, { status: "resolved" }).then((d) => {
          replacePost(d.post);
          loadStats();
          toast("Marked as resolved. Great teamwork! 🎉");
        })
      ),
    onReopen: (post) => run(api.patch(`/api/posts/${post.id}`, { status: "open" }).then((d) => replacePost(d.post))),
    onDelete: (post) => {
      if (!window.confirm(`Delete “${post.title}”?`)) return;
      run(
        api.del(`/api/posts/${post.id}`).then(() => {
          setPosts((list) => list.filter((p) => p.id !== post.id));
          toast("Post deleted.");
        })
      );
    },
    onMessage: requireLogin((userId) => navigate(`#/messages/${userId}`)),
    onReport: requireLogin((type, id, label) => setModal({ kind: "report", target: { type, id, label } })),
  };

  const openReport = requireLogin((type, id, label, onDone) => setModal({ kind: "report", target: { type, id, label }, onDone }));

  const createPost = async (form) => {
    const d = await api.post("/api/posts", { ...form, lat: center.lat, lng: center.lng });
    setPosts((list) => [d.post, ...list]);
    closeModal();
    toast(d.post.type === "need" ? "Your need has been shared with the neighborhood 📣" : "Your idea is live! 💡");
    navigate("#posts");
  };

  const createEvent = async (form) => {
    await api.post("/api/events", { ...form, lat: center.lat, lng: center.lng });
    await Promise.all([loadEvents(), loadStats()]);
    closeModal();
    toast("Event created! 🎉");
  };

  const toggleJoin = requireLogin((ev) =>
    run(
      api.post(`/api/events/${ev.id}/join`).then((d) => {
        replaceEvent(d.event);
        toast(d.event.joinedByMe ? `You joined “${ev.title}”! 🙌` : "You left the event.");
      })
    )
  );

  /* ---------- render ---------- */
  let page;
  if (route.page === "verify") {
    const result = verificationResult.token === route.token ? verificationResult : { status: "loading" };
    page = (
      <section className="section page">
        <div className="container">
          <div className="auth-result">
            <div className="auth-icon" aria-hidden="true">{result.status === "success" ? "✓" : result.status === "error" ? "!" : "✉"}</div>
            <h1>{result.status === "success" ? "Email verified" : result.status === "already" ? "Email already verified" : result.status === "error" ? "Verification link unavailable" : "Verifying your email…"}</h1>
            <p>
              {result.status === "success"
                ? "Your account is ready. Welcome to supportTown!"
                : result.status === "already"
                  ? "This email address has already been confirmed. You can log in to your account."
                  : result.status === "error"
                    ? result.message
                    : "Please wait while we confirm your email address."}
            </p>
            {result.status === "success" && <button className="btn btn-primary" onClick={() => navigate("#")}>Continue to supportTown</button>}
            {(result.status === "already" || result.status === "error") && <button className="btn btn-primary" onClick={() => { navigate("#"); openAuth("login"); }}>Log in</button>}
          </div>
        </div>
      </section>
    );
  } else if (route.page === "messages") {
    page = user ? (
      <MessagesPage activeId={route.id} onReport={openReport} onUnreadChange={loadUnread} />
    ) : (
      <section className="section page">
        <div className="container center">
          <p className="empty">Log in to see your messages.</p>
          <button className="btn btn-primary" onClick={() => openAuth("login")}>Log in</button>
        </div>
      </section>
    );
  } else if (route.page === "admin") {
    page = user?.role === "admin" ? (
      <AdminPage />
    ) : (
      <section className="section page">
        <div className="container center">
          <p className="empty">{user ? "Administrator access required." : "Log in with an administrator account to continue."}</p>
          {!user && <button className="btn btn-primary" onClick={() => openAuth("login")}>Log in</button>}
        </div>
      </section>
    );
  } else if (route.page === "user" && route.id) {
    page = <ProfilePage userId={route.id} onMessage={postActions.onMessage} onReport={openReport} />;
  } else {
    page = (
      <>
        <Hero loc={loc} onLocate={handleLocate} stats={stats} user={user} onSignup={() => openAuth("register")} />
        <Steps />
        <MapSection loc={loc} center={center} located={located} loading={loc.status === "loading"} posts={posts} events={events} onLocate={locate} />
        <PostsSection
          posts={posts}
          center={center}
          meId={user?.id}
          actions={postActions}
          onCreate={requireLogin((type) => setModal({ kind: "post", type }))}
        />
        <EventsSection
          events={events}
          weather={weather}
          onJoin={toggleJoin}
          onCreate={requireLogin(() => setModal({ kind: "event" }))}
          onReport={postActions.onReport}
        />
        <SafetySection />
        <Reasons />
      </>
    );
  }

  return (
    <>
      <Navbar unread={unread} onLogin={() => openAuth("login")} onSignup={() => openAuth("register")} onLogout={handleLogout} />
      <main>{page}</main>
      <Footer />

      {modal?.kind === "auth" && <AuthModal mode={modal.mode} onClose={closeModal} />}
      {modal?.kind === "post" && (
        <Modal title="Share with your neighborhood" onClose={closeModal}>
          <PostForm initialType={modal.type} onSubmit={createPost} />
        </Modal>
      )}
      {modal?.kind === "event" && (
        <Modal title="Organize an event" onClose={closeModal}>
          <EventForm onSubmit={createEvent} />
        </Modal>
      )}
      {modal?.kind === "report" && (
        <ReportModal
          target={modal.target}
          onClose={closeModal}
          onDone={() => {
            modal.onDone?.();
            loadPosts();
            loadEvents();
          }}
        />
      )}
    </>
  );
}
