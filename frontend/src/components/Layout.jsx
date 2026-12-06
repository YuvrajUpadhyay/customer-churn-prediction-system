import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <span className="brand">ChurnGuard AI</span>
          <nav>
            <NavLink to="/" end>Datasets</NavLink>
            <NavLink to="/predict">Predict one</NavLink>
            <NavLink to="/model">Model</NavLink>
          </nav>
          <div className="nav-user">
            <span className="muted">{user.name || user.email}</span>
            <button className="btn ghost" onClick={() => { logout(); navigate("/login"); }}>Log out</button>
          </div>
        </div>
      </header>
      <main className="container"><Outlet /></main>
    </>
  );
}
