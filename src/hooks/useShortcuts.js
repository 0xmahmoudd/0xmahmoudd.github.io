import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { WORKSPACES } from '../lib/content.js';

function isTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function useShortcuts({ onOpenSearch, isModalOpen }) {
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isModalOpen) return;
      if (isTypingTarget(event.target)) return;

      if (event.key === '/') {
        event.preventDefault();
        onOpenSearch();
        return;
      }

      const idx = Number(event.key) - 1;
      if (Number.isInteger(idx) && idx >= 0 && idx < WORKSPACES.length) {
        event.preventDefault();
        navigate(`/${WORKSPACES[idx]}`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, onOpenSearch, isModalOpen]);
}
