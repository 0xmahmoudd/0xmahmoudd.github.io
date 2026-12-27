import React from 'react';

export default function Pane({ path, actions, className = '', bodyClassName = '', children }) {
  return (
    <section className={`pane ${className}`.trim()}>
      <div className="pane-bar">
        <span className="pane-path" title={`~/${path}`}>
          <span className="pane-path-dot" aria-hidden="true" />
          <span>~/{path}</span>
        </span>
        {actions ? <div className="pane-actions">{actions}</div> : null}
      </div>
      <div className={`pane-body ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}
