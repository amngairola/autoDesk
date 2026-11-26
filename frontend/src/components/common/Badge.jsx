import React from 'react';

export const StatusBadge = ({ status }) => {
  const styles = {
    OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200/90 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200/90 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/80',
    RESOLVED: 'bg-purple-50 text-purple-700 border-purple-200/90 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/80',
    CLOSED: 'bg-slate-100 text-slate-700 border-slate-200/90 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700/80',
  };

  const labels = {
    OPEN: 'Open',
    IN_PROGRESS: 'In Progress',
    RESOLVED: 'Resolved',
    CLOSED: 'Closed',
  };

  const currentStyle = styles[status] || styles.OPEN;
  const currentLabel = labels[status] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border shadow-2xs ${currentStyle}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80"></span>
      {currentLabel}
    </span>
  );
};

export const PriorityBadge = ({ priority }) => {
  const styles = {
    LOW: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    MEDIUM: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    HIGH: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    URGENT: 'bg-rose-50 text-rose-700 border-rose-200 font-bold dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  };

  const labels = {
    LOW: 'Low',
    MEDIUM: 'Medium',
    HIGH: 'High',
    URGENT: 'Urgent',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md border shadow-2xs ${
        styles[priority] || styles.MEDIUM
      }`}
    >
      {labels[priority] || priority}
    </span>
  );
};

export const CategoryBadge = ({ category }) => {
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/80 shadow-2xs">
      {category}
    </span>
  );
};

export const RoleBadge = ({ role }) => {
  return role === 'ADMIN' ? (
    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded-md bg-violet-50 text-violet-700 border border-violet-200 dark:bg-violet-950/70 dark:text-violet-300 dark:border-violet-800/80 shadow-2xs">
      Admin
    </span>
  ) : (
    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded-md bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700/80 shadow-2xs">
      User
    </span>
  );
};
