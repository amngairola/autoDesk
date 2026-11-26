import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import api from '../../api/axios';
import { queryClient } from '../../api/queryClient';
import { ArrowLeft, Send, AlertCircle, CheckCircle2 } from 'lucide-react';

export const CreateTicket = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'TECHNICAL',
    priority: 'MEDIUM',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [success, setSuccess] = useState(false);

  // TanStack Query Mutation: Create Ticket
  const createMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/tickets', payload);
      return res.data;
    },
    onSuccess: (data) => {
      setSuccess(true);
      // Invalidate tickets query cache so user & admin feeds automatically refresh
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setTimeout(() => {
        navigate(`/tickets/${data.data._id}`);
      }, 1000);
    },
    onError: (err) => {
      if (err.response?.data?.errors && Array.isArray(err.response.data.errors)) {
        const serverErrors = {};
        err.response.data.errors.forEach((e) => {
          serverErrors[e.field] = e.message;
        });
        setFieldErrors(serverErrors);
      } else {
        setGeneralError(err.response?.data?.message || 'Failed to submit ticket. Please try again.');
      }
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFieldErrors({});
    setGeneralError('');

    // Client side quick validations
    const errors = {};
    if (!formData.title || formData.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters long.';
    }
    if (!formData.description || formData.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters long.';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    createMutation.mutate(formData);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/dashboard"
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-white dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-850 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Create Support Ticket</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submit an inquiry or incident report to our technical and support teams.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 sm:p-8 transition-colors">
        {success ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Ticket Created Successfully!</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Redirecting to your new ticket details...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {generalError && (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{generalError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Ticket Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Brief summary of the issue (e.g., Cannot export invoices to CSV)"
                className={`w-full px-3.5 py-2 text-sm border rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 transition-colors ${
                  fieldErrors.title
                    ? 'border-rose-300 dark:border-rose-700 focus:ring-rose-500 focus:border-rose-500'
                    : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400'
                }`}
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.title}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                >
                  <option value="TECHNICAL">Technical Issue</option>
                  <option value="BILLING">Billing & Payments</option>
                  <option value="GENERAL">General Inquiry</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Urgency / Priority
                </label>
                <select
                  name="priority"
                  value={formData.priority}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400"
                >
                  <option value="LOW">Low - General Question / Minor</option>
                  <option value="MEDIUM">Medium - Normal workflow impact</option>
                  <option value="HIGH">High - Significant business issue</option>
                  <option value="URGENT">Urgent - Complete outage / Critical</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Detailed Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                name="description"
                rows={6}
                value={formData.description}
                onChange={handleChange}
                placeholder="Provide comprehensive details: steps to reproduce, expected outcome vs actual behavior, error messages..."
                className={`w-full px-3.5 py-2.5 text-sm border rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 transition-colors ${
                  fieldErrors.description
                    ? 'border-rose-300 dark:border-rose-700 focus:ring-rose-500 focus:border-rose-500'
                    : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/20 focus:border-brand-500 dark:focus:border-brand-400'
                }`}
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.description}</p>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <Link
                to="/dashboard"
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm focus:outline-hidden focus:ring-2 focus:ring-brand-500 disabled:opacity-50 transition-colors"
              >
                {createMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
