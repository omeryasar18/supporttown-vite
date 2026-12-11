import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

const LINKS = [
  ["#how", "How It Works"],
  ["#neighborhood", "Map"],
  ["#posts", "Needs & Ideas"],
  ["#events", "Events"],
  ["#safety", "Safety"],
];

export default function Navbar({ unread, onLogin, onSignup, onLogout }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={"navbar" + (scrolled ? " scrolled" : "")}>
      <div className="container nav-inner">
        <a href="#" className="logo">support<span>Town</span></a>
        <nav className={"nav-links" + (open ? " open" : "")}>
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>
          ))}
        </nav>

        <div className="nav-user">
          {user ? (
            <>
              <a href="#/messages" className="icon-link" title="Messages" aria-label="Messages">
                💬{unread > 0 && <span className="count-badge">{unread > 9 ? "9+" : unread}</span>}
              </a>
              <a href={`#/user/${user.id}`} className="avatar-link" title="My profile">
                <span className="avatar sm">{user.name[0]}</span>
                <span className="avatar-name">{user.name.split(" ")[0]}</span>
              </a>
              {user.role === "admin" && <a href="#/admin" className="btn btn-ghost btn-sm">Admin</a>}
              <button className="btn btn-ghost btn-sm" onClick={onLogout}>Log out</button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" onClick={onLogin}>Log in</button>
              <button className="btn btn-primary btn-sm" onClick={onSignup}>Sign up</button>
            </>
          )}
        </div>
        <button className="menu-toggle" aria-label="Menu" onClick={() => setOpen((o) => !o)}>☰</button>
      </div>
    </header>
  );
}
