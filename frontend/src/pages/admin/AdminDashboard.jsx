import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import {
  Inbox,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  TrendingUp,
  Activity,
} from 'lucide-react';

export const AdminDashboard = () => {
  // TanStack Query: Fetch Admin Dashboard Stats & Activity Feed
  const {
    data: stats,
    isLoading,
    error: queryError,
  } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: async () => {
      const res = await api.get('/admin/dashboard');
      return res.data?.data;
    },
  });

  if (isLoading) {
    return <LoadingSpinner text="Compiling dashboard analytics..." />;
  }

  const error = queryError?.response?.data?.message || queryError?.message;

  if (error || !stats) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-rose-600 dark:text-rose-400">
        {error || 'Failed to load dashboard'}
      </div>
    );
  }

  const { overview = {}, priorityDistribution = {}, recentActivities = [] } = stats;

  const totalPriorityCount =
    (priorityDistribution.LOW || 0) +
    (priorityDistribution.MEDIUM || 0) +
    (priorityDistribution.HIGH || 0) +
    (priorityDistribution.URGENT || 0) || 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Admin Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time helpdesk metrics, SLA tracking, and ticket queue activity.
          </p>
        </div>
        <Link
          to="/admin/tickets"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700 shadow-sm transition-colors"
        >
          Manage All Tickets
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Total Tickets
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{overview.total || 0}</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <Inbox className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors">
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
            Open
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{overview.open || 0}</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <AlertCircle className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors">
          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
            In Progress
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{overview.inProgress || 0}</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors">
          <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider block">
            Resolved
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{overview.resolved || 0}</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs col-span-2 md:col-span-1 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Closed
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{overview.closed || 0}</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center">
              <XCircle className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Priority Distribution Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-6 transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Priority Breakdown</h2>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <span className="text-rose-600 dark:text-rose-400 font-bold">Urgent</span>
                <span>
                  {priorityDistribution.URGENT || 0} (
                  {Math.round(((priorityDistribution.URGENT || 0) / totalPriorityCount) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full"
                  style={{
                    width: `${((priorityDistribution.URGENT || 0) / totalPriorityCount) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <span className="text-amber-600 dark:text-amber-400 font-semibold">High</span>
                <span>
                  {priorityDistribution.HIGH || 0} (
                  {Math.round(((priorityDistribution.HIGH || 0) / totalPriorityCount) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full"
                  style={{
                    width: `${((priorityDistribution.HIGH || 0) / totalPriorityCount) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <span className="text-sky-600 dark:text-sky-400 font-semibold">Medium</span>
                <span>
                  {priorityDistribution.MEDIUM || 0} (
                  {Math.round(((priorityDistribution.MEDIUM || 0) / totalPriorityCount) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full"
                  style={{
                    width: `${((priorityDistribution.MEDIUM || 0) / totalPriorityCount) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <span className="text-slate-600 dark:text-slate-400 font-semibold">Low</span>
                <span>
                  {priorityDistribution.LOW || 0} (
                  {Math.round(((priorityDistribution.LOW || 0) / totalPriorityCount) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 dark:bg-slate-600 rounded-full"
                  style={{
                    width: `${((priorityDistribution.LOW || 0) / totalPriorityCount) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live System Activity Feed */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-4 transition-colors">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Helpdesk Activity</h2>
            </div>
            <span className="text-xs text-slate-400 dark:text-slate-400">Node EventEmitter Log</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {recentActivities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                No recent activity recorded yet.
              </div>
            ) : (
              recentActivities.map((act) => (
                <div key={act._id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {act.actor?.name || 'System'}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        performed{' '}
                        <span className="font-medium text-brand-700 dark:text-brand-300">
                          {act.action.replace('_', ' ')}
                        </span>
                      </span>
                    </p>
                    {act.ticket && (
                      <Link
                        to={`/admin/tickets/${act.ticket._id}`}
                        className="text-brand-600 dark:text-brand-400 hover:underline block truncate max-w-md font-medium"
                      >
                        Ticket: {act.ticket.title}
                      </Link>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {new Date(act.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
