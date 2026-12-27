import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext.jsx';
import { WORKSPACES } from '../lib/content.js';

export default function SearchModal() {
  const { site, isUnlocked, searchOpen, setSearchOpen } = usePortfolio();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const allItems = useMemo(() => {
    if (!site) return [];
    const items = [];
    const names = site.sectionNames || {};

    WORKSPACES.forEach((ws, i) => {
      items.push({
        key: `ws-${ws}`,
        title: names[ws] || ws,
        sub: `Workspace ${i + 1}`,
        kind: 'section',
        to: `/${ws}`,
        search: `${ws} ${names[ws] || ''}`.toLowerCase(),
      });
    });

    for (const project of site.projects || []) {
      items.push({
        key: `proj-${project.id}`,
        title: project.title,
        sub: project.summary,
        kind: 'project',
        to: `/projects/${project.id}`,
        search: `${project.title} ${project.summary} ${(project.stack || []).join(' ')}`.toLowerCase(),
      });

      for (const note of project.notes || []) {
        items.push({
          key: `note-${project.id}-${note.id}`,
          title: note.title,
          sub: `${project.title} · git log`,
          kind: 'note',
          to: `/projects/${project.id}`,
          search: `${note.title} ${note.body} ${project.title}`.toLowerCase(),
        });
      }

      for (const article of project.articles || []) {
        if (!isUnlocked && article.status !== 'published') continue;
        items.push({
          key: `art-${project.id}-${article.slug}`,
          title: article.title,
          sub: `${project.title} · article${article.status === 'draft' ? ' (draft)' : ''}`,
          kind: 'article',
          to: `/projects/${project.id}/${article.slug}`,
          search: `${article.title} ${article.summary || ''} ${(article.tags || []).join(' ')} ${project.title}`.toLowerCase(),
        });
      }
    }

    return items;
  }, [site, isUnlocked]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems.filter((item) => item.search.includes(q)).slice(0, 20);
  }, [allItems, query]);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  if (!searchOpen) return null;

  const choose = (item) => {
    setSearchOpen(false);
    navigate(item.to);
  };

  const onInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      choose(results[selectedIndex]);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search launcher"
      onClick={() => setSearchOpen(false)}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="search-input-wrap">
          <Search size={16} className="muted" />
          <input
            ref={inputRef}
            className="search-input"
            type="text"
            placeholder="Search sections, projects, notes, articles…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            aria-label="Search"
          />
          <button
            type="button"
            className="btn btn-sm btn-ghost btn-icon"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
          >
            <X size={16} />
          </button>
        </div>

        <div className="search-results">
          {results.length === 0 ? (
            <p className="muted mono" style={{ padding: '1rem', fontSize: '0.84rem' }}>
              No matches for "{query}".
            </p>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                className={`search-item ${idx === selectedIndex ? 'selected' : ''}`}
                onClick={() => choose(item)}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <span className="search-item-main">
                  <span className="search-item-title">{item.title}</span>
                  <span className="search-item-sub">{item.sub}</span>
                </span>
                <span className="chip">{item.kind}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
