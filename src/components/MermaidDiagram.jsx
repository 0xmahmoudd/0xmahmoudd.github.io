import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, Minus, Plus, RotateCcw } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

let mermaidModulePromise = null;

function loadMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid').then((m) => m.default || m);
  }
  return mermaidModulePromise;
}

export default function MermaidDiagram({ chart }) {
  const { theme } = useTheme();
  const rawId = useId();
  const safeId = `mmd-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    const renderId = `${safeId}-${Date.now()}`;

    const cleanupOrphan = () => {
      const stray = document.getElementById(renderId) || document.getElementById(`d${renderId}`);
      if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
    };

    const run = async () => {
      if (!String(chart || '').trim()) {
        if (active) {
          setSvg('');
          setError('Diagram is empty.');
        }
        return;
      }

      try {
        const mermaid = await loadMermaid();
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: theme === 'light' ? 'base' : 'base',
          themeVariables:
            theme === 'light'
              ? {
                  background: '#e6e9ef',
                  primaryColor: '#eff1f5',
                  primaryBorderColor: '#8839ef',
                  primaryTextColor: '#4c4f69',
                  secondaryColor: '#dce0e8',
                  tertiaryColor: '#f7f8fb',
                  lineColor: '#5c5f77',
                  textColor: '#4c4f69',
                  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                  fontSize: '14px',
                }
              : {
                  background: '#181825',
                  primaryColor: '#252538',
                  primaryBorderColor: '#cba6f7',
                  primaryTextColor: '#cdd6f4',
                  secondaryColor: '#1e1e2e',
                  tertiaryColor: '#313244',
                  lineColor: '#a6adc8',
                  textColor: '#cdd6f4',
                  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                  fontSize: '14px',
                },
          flowchart: {
            htmlLabels: false,
            curve: 'basis',
          },
        });

        await mermaid.parse(chart);
        const result = await mermaid.render(renderId, chart);
        if (active) {
          setSvg(result.svg);
          setError('');
        }
      } catch (err) {
        cleanupOrphan();
        if (active) {
          setSvg('');
          setError(err?.message || 'Invalid Mermaid diagram syntax.');
        }
      }
    };

    run();
    return () => {
      active = false;
      cleanupOrphan();
    };
  }, [chart, safeId, theme]);

  if (error) {
    return (
      <div className="mermaid-error" role="alert">
        <div className="mermaid-error-title">
          <AlertTriangle size={15} />
          <span>Diagram error (Mermaid)</span>
        </div>
        <div style={{ fontSize: '0.84rem' }}>{error}</div>
        <pre>{chart}</pre>
      </div>
    );
  }

  return (
    <div className="mermaid-card">
      <div className="mermaid-toolbar">
        <span>mermaid diagram</span>
        <div className="mermaid-controls">
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out diagram"
          >
            <Minus size={13} />
          </button>
          <span className="mono" style={{ fontSize: '0.72rem', minWidth: '2.8rem', textAlign: 'center' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in diagram"
          >
            <Plus size={13} />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setZoom(1)}
              aria-label="Reset diagram zoom"
            >
              <RotateCcw size={12} />
            </button>
          )}
        </div>
      </div>
      <div className="mermaid-scroll">
        <div
          className="mermaid-canvas"
          style={zoom !== 1 ? { transform: `scale(${zoom})`, width: `${100 / zoom}%` } : undefined}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    </div>
  );
}
