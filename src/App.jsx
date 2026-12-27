import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext.jsx';
import { useShortcuts } from './hooks/useShortcuts.js';
import TopBar from './components/TopBar.jsx';
import EditToolbar from './components/EditToolbar.jsx';
import SearchModal from './components/SearchModal.jsx';
import CvModal from './components/CvModal.jsx';
import EditAuthModal from './components/EditAuthModal.jsx';
import AboutPage from './pages/AboutPage.jsx';
import ExperiencePage from './pages/ExperiencePage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ArticlePage from './pages/ArticlePage.jsx';
import EducationPage from './pages/EducationPage.jsx';
import ContactPage from './pages/ContactPage.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const {
    site,
    loading,
    loadError,
    authModalOpen,
    cvModalOpen,
    searchOpen,
    setSearchOpen,
  } = usePortfolio();

  useShortcuts({
    onOpenSearch: () => setSearchOpen(true),
    isModalOpen: authModalOpen || cvModalOpen || searchOpen,
  });

  useEffect(() => {
    if (site?.profile?.name && !window.location.pathname.includes('/projects/')) {
      document.title = `${site.profile.name} — ${site.profile.role || 'Software Engineer'}`;
    }
  }, [site]);

  if (loading) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '1rem' }}>
        <p className="mono muted" style={{ fontSize: '0.9rem' }}>loading portfolio…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '1rem' }}>
        <div className="alert alert-error" style={{ maxWidth: '30rem' }}>
          <span>{loadError}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <ScrollToTop />
      <TopBar />
      <EditToolbar />

      <main className="workspace-main">
        <Routes>
          <Route path="/" element={<Navigate to="/about" replace />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectsPage />} />
          <Route path="/projects/:projectId/:slug" element={<ArticlePage />} />
          <Route path="/education" element={<EducationPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<Navigate to="/about" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <span>{site?.profile?.name || 'Mahmoud Ayman'}</span>
        <span>shortcuts: 1-5 workspaces · / search</span>
      </footer>

      <SearchModal />
      <CvModal />
      <EditAuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <PortfolioProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </PortfolioProvider>
    </ThemeProvider>
  );
}
