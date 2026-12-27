import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Briefcase,
  FolderGit2,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  Search,
  Sun,
  Unlock,
  User,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { WORKSPACES } from '../lib/content.js';

const ICONS = {
  about: User,
  experience: Briefcase,
  projects: FolderGit2,
  education: GraduationCap,
  contact: Mail,
};

export default function TopBar() {
  const { theme, toggleTheme } = useTheme();
  const { site, isUnlocked, dirtyCount, setSearchOpen, openEditAuth, lockEditMode } = usePortfolio();
  const names = site?.sectionNames || {};
  const brand = site?.profile?.name || 'Portfolio';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/about" className="brand-mark" aria-label="Home">
            <span className="brand-dot" aria-hidden="true" />
            <span>{brand}</span>
          </Link>

          <nav className="ws-nav-desktop" aria-label="Workspaces">
            {WORKSPACES.map((ws, index) => (
              <NavLink
                key={ws}
                to={`/${ws}`}
                className={({ isActive }) => `ws-pill ${isActive ? 'active' : ''}`}
              >
                <span className="ws-pill-num">{index + 1}</span>
                <span>{names[ws] || ws}</span>
              </NavLink>
            ))}
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSearchOpen(true)}
              aria-label="Search site"
            >
              <Search size={14} />
              <span className="hide-mobile">Search</span>
              <span className="kbd hide-mobile">/</span>
            </button>

            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {isUnlocked ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={lockEditMode}
                title="Lock edit mode"
              >
                <span className={`edit-indicator-dot ${dirtyCount > 0 ? 'dirty' : ''}`} aria-hidden="true" />
                <Unlock size={13} />
                <span className="hide-mobile">Lock</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => openEditAuth('auto')}
                title="Unlock edit mode"
              >
                <Lock size={13} />
                <span className="hide-mobile">Edit</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <nav className="bottom-nav-mobile" aria-label="Mobile navigation">
        {WORKSPACES.map((ws) => {
          const Icon = ICONS[ws] || User;
          return (
            <NavLink
              key={ws}
              to={`/${ws}`}
              className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{names[ws] || ws}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
