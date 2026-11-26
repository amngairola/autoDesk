import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import api from '../../api/axios';
import { queryClient } from '../../api/queryClient';
import { StatusBadge, PriorityBadge, CategoryBadge, RoleBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import {
  ArrowLeft,
  Clock,
  User,
  Send,
  History,
  MessageSquare,
  CheckCircle,
  ShieldAlert,
} from 'lucide-react';

export const AdminTicketDetail = () => {
  const { id } = useParams();

  const [activeTab, setActiveTab] = useState('comments');
  const [newComment, setNewComment] = useState('');
  const [updateMessage, setUpdateMessage] = useState('');

  // 1. TanStack Query: Fetch Admin Ticket Details
  const {
    data: ticket,
    isLoading: loadingTicket,
    error: ticketError,
  } = useQuery({
    queryKey: ['admin', 'ticket', id],
    queryFn: async () => {
      const res = await api.get(`/admin/tickets/${id}`);
      return res.data?.data;
    },
  });

  // 2. TanStack Query: Fetch Comments
  const { data: comments = [] } = useQuery({
    queryKey: ['ticket', id, 'comments'],
    queryFn: async () => {
      const res = await api.get(`/tickets/${id}/comments`);
      return res.data?.data || [];
    },
  });

  // 3. TanStack Query: Fetch Activity Timeline
  const { data: activities = [] } = useQuery({
    queryKey: ['ticket', id, 'activity'],
    queryFn: async () => {
      const res = await api.get(`/tickets/${id}/activity`);
      return res.data?.data || [];
    },
  });

  // 4. TanStack Query: Fetch List of Active Admins for Assignment
  const { data: admins = [] } = useQuery({
    queryKey: ['admin', 'admins'],
    queryFn: async () => {
      const res = await api.get('/admin/admins');
      return res.data?.data || [];
    },
  });

  // Mutation: Update Status or Priority
  const updateTicketMutation = useMutation({
    mutationFn: async (patchData) => {
      const res = await api.patch(`/admin/tickets/${id}`, patchData);
      return res.data;
    },
    onSuccess: (data, variables) => {
      if (variables.status) {
        setUpdateMessage(`Status successfully updated to ${variables.status}`);
      } else if (variables.priority) {
        setUpdateMessage(`Priority tier updated to ${variables.priority}`);
      }
      queryClient.invalidateQueries({ queryKey: ['admin', 'ticket', id] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activity'] });
    },
    onError: (err) => {
      alert(err.response?.data?.message || 'Failed to update ticket.');
    },
  });

  // Mutation: Assign Ticket to Admin
  const assignTicketMutation = useMutation({
    mutationFn: async (assignedTo) => {
      const res = await api.patch(`/admin/tickets/${id}/assign`, { assignedTo });
      return res.data;
    },
    onSuccess: () => {
      setUpdateMessage('Ticket assignment updated successfully');
      queryClient.invalidateQueries({ queryKey: ['admin', 'ticket', id] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activity'] });
    },
    onError: (err) => {
      alert(err.response?.data?.message || 'Failed to assign ticket.');
    },
  });

  // Mutation: Post Staff Comment
  const addCommentMutation = useMutation({
    mutationFn: async (message) => {
      const res = await api.post(`/tickets/${id}/comments`, { message });
      return res.data;
    },
    onSuccess: () => {
      setNewComment('');
      queryClient.invalidateQueries({ queryKey: ['ticket', id, 'comments'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activity'] });
    },
    onError: (err) => {
      alert(err.response?.data?.message || 'Failed to post reply.');
    },
  });

  const handleStatusChange = (newStatus) => {
    setUpdateMessage('');
    updateTicketMutation.mutate({ status: newStatus });
  };

  const handlePriorityChange = (newPriority) => {
    setUpdateMessage('');
    updateTicketMutation.mutate({ priority: newPriority });
  };

  const handleAssignChange = (adminId) => {
    setUpdateMessage('');
    assignTicketMutation.mutate(adminId);
  };

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    addCommentMutation.mutate(newComment.trim());
  };

  if (loadingTicket) {
    return <LoadingSpinner text="Fetching administrative ticket data..." />;
  }

  const error = ticketError?.response?.data?.message || ticketError?.message;

  if (error || !ticket) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-rose-600 dark:text-rose-400">
        {error || 'Ticket not found'}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/tickets"
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-white dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-850 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-medium text-slate-400 dark:text-slate-500">
                #{ticket._id.slice(-6).toUpperCase()}
              </span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{ticket.title}</h1>
          </div>
        </div>

        {updateMessage && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{updateMessage}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Section */}
        <div className="lg:col-span-2 space-y-6">
          {/* User & Issue Details Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-4 transition-colors">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <User className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                <span className="font-semibold">{ticket.createdBy?.name}</span>
                <span className="text-slate-400 dark:text-slate-500">({ticket.createdBy?.email})</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                <Clock className="w-3.5 h-3.5" />
                <span>{new Date(ticket.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
          </div>

          {/* Discussion & Activity Tabs */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden transition-colors">
            <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850/80">
              <button
                onClick={() => setActiveTab('comments')}
                className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeTab === 'comments'
                    ? 'border-brand-600 text-brand-700 dark:text-brand-400 bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                Customer Discussion ({comments.length})
              </button>
              <button
                onClick={() => setActiveTab('activity')}
                className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${
                  activeTab === 'activity'
                    ? 'border-brand-600 text-brand-700 dark:text-brand-400 bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <History className="w-4 h-4" />
                Audit Logs ({activities.length})
              </button>
            </div>

            {/* Comments Thread */}
            {activeTab === 'comments' && (
              <div className="p-6 space-y-6">
                <div className="space-y-4">
                  {comments.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 dark:text-slate-500">
                      No customer replies yet. Post a response below to initiate conversation.
                    </div>
                  ) : (
                    comments.map((comment) => {
                      const isStaff = comment.author?.role === 'ADMIN';
                      return (
                        <div
                          key={comment._id}
                          className={`p-4 rounded-xl border text-sm space-y-2 transition-colors ${
                            isStaff
                              ? 'bg-brand-50/40 dark:bg-brand-950/40 border-brand-200/80 dark:border-brand-800/60 mr-4'
                              : 'bg-slate-50/70 dark:bg-slate-850/60 border-slate-200/80 dark:border-slate-800 ml-4'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {comment.author?.name}
                              </span>
                              <RoleBadge role={comment.author?.role} />
                            </div>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              {new Date(comment.createdAt).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap text-xs sm:text-sm">
                            {comment.message}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Comment Input */}
                <form onSubmit={handleCommentSubmit} className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Respond as Support Representative
                  </label>
                  <textarea
                    rows={3}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Type official response or support update for the client..."
                    required
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={addCommentMutation.isPending || !newComment.trim()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700 rounded-lg shadow-sm disabled:opacity-50 transition-colors"
                    >
                      {addCommentMutation.isPending ? 'Sending...' : 'Post Support Reply'}
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Audit Log Timeline */}
            {activeTab === 'activity' && (
              <div className="p-6">
                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {activities.map((act) => (
                    <div key={act._id} className="relative">
                      <div className="absolute -left-[27px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 bg-slate-700 dark:bg-slate-400 shadow-2xs" />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                            {act.action}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">by</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {act.actor?.name || 'System'}
                          </span>
                          <RoleBadge role={act.actor?.role} />
                        </div>
                        {act.details && (
                          <pre className="text-[11px] text-slate-600 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 overflow-x-auto">
                            {JSON.stringify(act.details, null, 2)}
                          </pre>
                        )}
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {new Date(act.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Admin Action Controls Sidebar */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-5 transition-colors">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <ShieldAlert className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Staff Controls
              </h3>
            </div>

            {/* Status Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ticket Status
              </label>
              <select
                value={ticket.status || ''}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={updateTicketMutation.isPending}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>

            {/* Priority Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Priority Tier
              </label>
              <select
                value={ticket.priority || ''}
                onChange={(e) => handlePriorityChange(e.target.value)}
                disabled={updateTicketMutation.isPending}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>

            {/* Admin Assignment */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Assigned Administrator
              </label>
              <select
                value={ticket.assignedTo?._id || ticket.assignedTo || ''}
                onChange={(e) => handleAssignChange(e.target.value)}
                disabled={assignTicketMutation.isPending}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
              >
                <option value="">-- Unassigned --</option>
                {admins.map((adm) => (
                  <option key={adm._id} value={adm._id}>
                    {adm.name} ({adm.email})
                  </option>
                ))}
              </select>
            </div>

            {/* Metadata Info */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Category:</span>
                <CategoryBadge category={ticket.category} />
              </div>
              <div className="flex justify-between">
                <span>Created:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {new Date(ticket.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Last Updated:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {new Date(ticket.updatedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
