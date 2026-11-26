import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import api from '../../api/axios';
import { queryClient } from '../../api/queryClient';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge, PriorityBadge, CategoryBadge, RoleBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import {
  ArrowLeft,
  Clock,
  User,
  Send,
  Edit2,
  Trash2,
  History,
  MessageSquare,
  AlertCircle,
  X,
} from 'lucide-react';

export const TicketDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('comments');
  const [newComment, setNewComment] = useState('');

  // Edit Modal State
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '' });
  const [editError, setEditError] = useState('');

  // 1. TanStack Query: Fetch Ticket Details
  const {
    data: ticket,
    isLoading: loadingTicket,
    error: ticketError,
  } = useQuery({
    queryKey: ['ticket', id],
    queryFn: async () => {
      const res = await api.get(`/tickets/${id}`);
      return res.data?.data;
    },
  });

  // Populate editForm when ticket data is loaded or changes
  useEffect(() => {
    if (ticket) {
      setEditForm({
        title: ticket.title || '',
        description: ticket.description || '',
        category: ticket.category || 'TECHNICAL',
      });
    }
  }, [ticket]);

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

  // Mutation: Add Comment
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
      alert(err.response?.data?.message || 'Failed to post comment.');
    },
  });

  // Mutation: Update Ticket Details (OPEN only)
  const updateTicketMutation = useMutation({
    mutationFn: async (formData) => {
      const res = await api.patch(`/tickets/${id}`, formData);
      return res.data;
    },
    onSuccess: () => {
      setIsEditing(false);
      setEditError('');
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id, 'activity'] });
    },
    onError: (err) => {
      setEditError(err.response?.data?.message || 'Failed to update ticket.');
    },
  });

  // Mutation: Delete Ticket (OPEN only)
  const deleteTicketMutation = useMutation({
    mutationFn: async () => {
      const res = await api.delete(`/tickets/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      navigate('/dashboard');
    },
    onError: (err) => {
      alert(err.response?.data?.message || 'Failed to delete ticket.');
    },
  });

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    addCommentMutation.mutate(newComment.trim());
  };

  const handleUpdateTicket = (e) => {
    e.preventDefault();
    setEditError('');
    updateTicketMutation.mutate(editForm);
  };

  const handleDeleteTicket = () => {
    if (
      window.confirm(
        'Are you sure you want to permanently delete this ticket? Associated comments will be removed.'
      )
    ) {
      deleteTicketMutation.mutate();
    }
  };

  if (loadingTicket) {
    return <LoadingSpinner text="Loading ticket details..." />;
  }

  if (ticketError || !ticket) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {ticketError?.response?.data?.message || 'Ticket Not Found'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
          The requested ticket does not exist or you do not have permission to access it.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const isOwner = ticket.createdBy?._id === user?._id || ticket.createdBy === user?._id;
  const isEditable = isOwner && ticket.status === 'OPEN';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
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

        {/* Action Buttons for eligible ticket */}
        {isEditable && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-750 rounded-lg shadow-2xs transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit Ticket
            </button>
            <button
              onClick={handleDeleteTicket}
              disabled={deleteTicketMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-850 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg shadow-2xs transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area: Description + Comments / Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ticket Description Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-4 transition-colors">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5" />
                <span>Opened by {ticket.createdBy?.name || 'User'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{new Date(ticket.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
          </div>

          {/* Tabs: Comments vs Activity */}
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
                Discussion ({comments.length})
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
                Activity Timeline ({activities.length})
              </button>
            </div>

            {/* Comments Thread */}
            {activeTab === 'comments' && (
              <div className="p-6 space-y-6">
                <div className="space-y-4">
                  {comments.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 dark:text-slate-500">
                      No comments yet. Post an update below to communicate with the support team.
                    </div>
                  ) : (
                    comments.map((comment) => {
                      const isStaff = comment.author?.role === 'ADMIN';
                      return (
                        <div
                          key={comment._id}
                          className={`p-4 rounded-xl border text-sm space-y-2 transition-colors ${
                            isStaff
                              ? 'bg-brand-50/40 dark:bg-brand-950/40 border-brand-200/80 dark:border-brand-800/60 ml-4'
                              : 'bg-slate-50/70 dark:bg-slate-850/60 border-slate-200/80 dark:border-slate-800 mr-4'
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

                {/* Comment Form */}
                {ticket.status === 'CLOSED' ? (
                  <div className="p-3.5 bg-slate-100 dark:bg-slate-800/70 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
                    This ticket has been marked as CLOSED. New comments are disabled.
                  </div>
                ) : (
                  <form onSubmit={handleCommentSubmit} className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Post a Reply
                    </label>
                    <textarea
                      rows={3}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add information, response, or follow-up questions..."
                      required
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={addCommentMutation.isPending || !newComment.trim()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm disabled:opacity-50 transition-colors"
                      >
                        {addCommentMutation.isPending ? 'Sending...' : 'Send Message'}
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Activity History Timeline */}
            {activeTab === 'activity' && (
              <div className="p-6">
                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {activities.map((act) => (
                    <div key={act._id} className="relative group">
                      <div className="absolute -left-[27px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 bg-brand-500 shadow-2xs" />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {act.action.replace('_', ' ')}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">by</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {act.actor?.name || 'System'}
                          </span>
                        </div>
                        {act.details && (
                          <div className="text-xs text-slate-600 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-950 p-2 rounded-lg border border-slate-100 dark:border-slate-800 inline-block">
                            {act.action === 'STATUS_CHANGED' && (
                              <span>
                                Status changed: <b>{act.details.oldStatus}</b> → <b>{act.details.newStatus}</b>
                              </span>
                            )}
                            {act.action === 'PRIORITY_CHANGED' && (
                              <span>
                                Priority changed: <b>{act.details.oldPriority}</b> → <b>{act.details.newPriority}</b>
                              </span>
                            )}
                            {act.action === 'TICKET_CREATED' && (
                              <span>Ticket created with category {act.details.category}</span>
                            )}
                            {act.action === 'TICKET_UPDATED' && (
                              <span>Updated ticket parameters</span>
                            )}
                            {act.action === 'COMMENT_ADDED' && (
                              <span>Comment posted</span>
                            )}
                            {act.action === 'TICKET_RESOLVED' && (
                              <span>Ticket resolved</span>
                            )}
                          </div>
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

        {/* Right Sidebar: Ticket Metadata */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 space-y-4 transition-colors">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800">
              Ticket Details
            </h3>

            <div className="space-y-3.5 text-xs">
              <div>
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Status</span>
                <StatusBadge status={ticket.status} />
              </div>

              <div>
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Priority</span>
                <PriorityBadge priority={ticket.priority} />
              </div>

              <div>
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Category</span>
                <CategoryBadge category={ticket.category} />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Assigned Support Agent</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {ticket.assignedTo ? ticket.assignedTo.name : 'Unassigned (In triage)'}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Created At</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {new Date(ticket.createdAt).toLocaleString()}
                </p>
              </div>

              <div>
                <span className="text-slate-400 dark:text-slate-400 block mb-1">Last Updated</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {new Date(ticket.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Ticket Modal (for OPEN status tickets) */}
      {isEditing && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4 border border-slate-200 dark:border-slate-750 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Edit Ticket Details</h3>
              <button
                onClick={() => setIsEditing(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-300">
                {editError}
              </div>
            )}

            <form onSubmit={handleUpdateTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Title</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                >
                  <option value="TECHNICAL">TECHNICAL</option>
                  <option value="BILLING">BILLING</option>
                  <option value="GENERAL">GENERAL</option>
                  <option value="OTHER">OTHER</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <textarea
                  rows={5}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateTicketMutation.isPending}
                  className="px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                >
                  {updateTicketMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
