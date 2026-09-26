import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Lock, ArrowRight, Eye, EyeOff, User, School, ShieldCheck } from 'lucide-react';

export const LoginView: React.FC = () => {
  const { db, login } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Please enter your staff email or username.');
      return;
    }
    setIsSubmitting(true);
    try {
      const ok = login(cleanId, password);
      if (!ok) {
        setError('Invalid staff credentials. Please check your username/email and password.');
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
        {/* Top Header */}
        <div className="bg-slate-950 p-6 text-center text-white border-b border-slate-800">
          <div className="w-16 h-16 mx-auto mb-3 bg-white p-1 rounded-2xl shadow-md flex items-center justify-center">
            {db.school.logo ? (
              <img
                src={db.school.logo}
                alt="School Logo"
                className="w-full h-full object-contain"
              />
            ) : (
              <School className="w-8 h-8 text-blue-900" />
            )}
          </div>
          <h1 className="text-lg font-black tracking-tight uppercase">
            {db.school.name || 'Masaba Secondary School'}
          </h1>
          {db.school.motto && (
            <p className="text-amber-400 text-xs font-semibold mt-1 italic tracking-wide">
              "{db.school.motto}"
            </p>
          )}
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950 border border-blue-800 text-[11px] text-blue-200 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>Academic Year {db.academicConfig.activeYear} • {db.academicConfig.activeTerm}</span>
          </div>
        </div>

        {/* Form area */}
        <div className="p-6">
          <div className="mb-5 text-center">
            <h2 className="text-base font-bold text-slate-800">Staff Portal Authentication</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your authorized staff credentials to access school records
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Staff Email or Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. admin or staff email"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded-xl text-xs transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{isSubmitting ? 'Authenticating...' : 'Sign In to SMIS'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Institutional note */}
          <div className="mt-6 pt-4 border-t border-slate-100 text-center">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Default system administrator account: <code className="font-bold text-slate-700">admin</code> (Password: <code className="font-bold text-slate-700">admin</code>)
            </p>
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
          <span>{db.school.address || 'Standard Assessment Framework: CA (20%) + Exam (80%)'}</span>
        </div>
      </div>
    </div>
  );
};
