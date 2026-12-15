import React from 'react';
import type { StatusConfig } from '../lib/status';

interface StatusBadgeProps {
  config: StatusConfig;
  showDot?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ config, showDot = false }) => {
  return (
    <span className={`badge-base ${config.className}`}>
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {config.label}
    </span>
  );
};

