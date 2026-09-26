import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { User, UserRole } from '../types';
import { KeyRound, Plus, Edit, Trash2, X, Shield, Lock, Camera, Upload } from 'lucide-react';
import { compressImage } from '../utils/imageCompressor';

export const UsersView: React.FC = () => {
  const { db, can, addUser, updateUser, deleteUser, currentUser, showToast } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    username: '',
    name: '',
    email: '',
    phone: '',
    role: 'Teacher' as UserRole,
    status: 'Active' as 'Active' | 'Inactive',
    teacherId: '',
    password: '',
    confirmPassword: '',
    photo: '',
  });

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      name: '',
      email: '',
      phone: '',
      role: 'Teacher',
      status: 'Active',
      teacherId: db.teachers[0]?.id || '',
      password: '',
      confirmPassword: '',
      photo: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (u: User) => {
    setEditingUser(u);
    setFormData({
      username: u.username,
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      status: u.status || 'Active',
      teacherId: u.teacherId || '',
      password: '',
      confirmPassword: '',
      photo: u.photo || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      showToast('Please enter a valid email address (e.g., user@school.ac.ug).', 'error');
      return;
    }

    // Password validation for new users or password change
    if (!editingUser) {
      if (!formData.password) {
        showToast('Password is required for new accounts.', 'error');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        showToast('Password and Confirm Password do not match.', 'error');
        return;
      }
    } else if (formData.password) {
      if (formData.password !== formData.confirmPassword) {
        showToast('New Password and Confirm Password do not match.', 'error');
        return;
      }
    }

    if (editingUser) {
      updateUser(editingUser.id, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        status: formData.status,
        teacherId: formData.role === 'Teacher' ? formData.teacherId : undefined,
        photo: formData.photo,
        ...(formData.password.trim() ? { password: formData.password.trim() } : {}),
      });
    } else {
      const ok = addUser({
        username: formData.username.trim().toLowerCase(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        status: formData.status,
        teacherId: formData.role === 'Teacher' ? formData.teacherId : undefined,
        password: formData.password.trim(),
        photo: formData.photo,
      });
      if (!ok) return; // Error toast shown by addUser
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string, name: string) => {
    if (id === currentUser?.id) {
      alert('You cannot delete your own logged-in administrator account.');
      return;
    }
    if (window.confirm(`Delete user account for "${name}"?`)) {
      deleteUser(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            User Accounts & Security Permissions (RBAC)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Control system access across Administrator, Head Teacher, DOS, Examination Officer, and Teachers
          </p>
        </div>

        {can('users', 'create') && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create User Account</span>
          </button>
        )}
      </div>

      {/* Role Descriptions Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <span className="font-bold text-slate-900 block text-[11px]">Administrator</span>
          <p className="text-slate-500 text-[10px] mt-0.5">Full institution authority: branding, configuration, audit trail.</p>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <span className="font-bold text-slate-900 block text-[11px]">Head Teacher</span>
          <p className="text-slate-500 text-[10px] mt-0.5">Executive sign-off, broadsheets, report card endorsement.</p>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <span className="font-bold text-slate-900 block text-[11px]">Director of Studies (DOS)</span>
          <p className="text-slate-500 text-[10px] mt-0.5">Curriculum, allocations, admissions, promotion, broadsheets.</p>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <span className="font-bold text-slate-900 block text-[11px]">Examination Officer</span>
          <p className="text-slate-500 text-[10px] mt-0.5">Assessment schedules, mark entry supervision, broadsheets.</p>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-xl">
          <span className="font-bold text-blue-900 block text-[11px]">Teacher</span>
          <p className="text-slate-500 text-[10px] mt-0.5">Assigned classes/subjects only. CA and Exam recording. No report cards.</p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Username / Email</th>
                <th className="py-3 px-4">Contact Phone</th>
                <th className="py-3 px-4">System Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Linked Staff Member</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.users.map(u => {
                const linkedTeacher = db.teachers.find(t => t.id === u.teacherId);
                const isCurrent = u.id === currentUser?.id;

                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {u.photo ? (
                          <img
                            src={u.photo}
                            alt={u.name}
                            className="w-9 h-9 rounded-full object-cover border-2 border-blue-600 shadow-2xs shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-blue-900 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                            {u.name[0]}
                          </div>
                        )}
                        <div>
                          <span className="font-bold text-slate-900 block">{u.name}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold text-emerald-700">Currently Active Session</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      <div>@{u.username}</div>
                      <div className="text-[10px] text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {u.phone || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === 'Administrator' ? 'bg-red-100 text-red-800' :
                        u.role === 'Head Teacher' ? 'bg-purple-100 text-purple-800' :
                        u.role === 'DOS' ? 'bg-blue-100 text-blue-800' :
                        u.role === 'Examination Officer' ? 'bg-amber-100 text-amber-800' :
                        'bg-emerald-100 text-emerald-800'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        (u.status || 'Active') === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        {u.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {linkedTeacher ? (
                        <span className="font-semibold text-slate-800">
                          {linkedTeacher.name} {linkedTeacher.initials ? `(${linkedTeacher.initials})` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">None (Direct System Account)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {can('users', 'edit') && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="Edit User"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        {can('users', 'delete') && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id, u.name)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>{editingUser ? 'Edit User Account' : 'Create User Account'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              {/* Profile Photo Upload */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="relative shrink-0">
                  {formData.photo ? (
                    <img
                      src={formData.photo}
                      alt="User Preview"
                      className="w-14 h-14 rounded-xl object-cover border-2 border-blue-600 shadow-2xs"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-blue-900 text-white font-bold flex items-center justify-center text-lg shadow-2xs">
                      {formData.name?.[0] || 'U'}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="block font-bold text-slate-700 text-xs">Profile Photo</span>
                  <p className="text-[10px] text-slate-500 mb-1.5">Upload staff picture for user identification</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-white px-2 py-1 rounded-lg border border-slate-300 shadow-2xs cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>{formData.photo ? 'Change' : 'Upload'}</span>
                    </button>
                    {formData.photo && (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, photo: '' }))}
                        className="text-[11px] font-bold text-red-600 hover:text-red-800 bg-white px-2 py-1 rounded-lg border border-slate-300 shadow-2xs cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const compressed = await compressImage(file, { maxWidth: 320, maxHeight: 320, quality: 0.8 });
                        setFormData(prev => ({ ...prev, photo: compressed }));
                      } catch (err) {
                        console.warn('Failed to compress user photo:', err);
                      }
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              {!editingUser && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Username (Login ID) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. jdoe or staff username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Staff Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="staff@school.ac.ug"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+256 700 000 000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Status *</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive (Suspended)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">System Security Role *</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                >
                  <option value="Administrator">Administrator (Super Admin)</option>
                  <option value="Head Teacher">Head Teacher</option>
                  <option value="DOS">Director of Studies (DOS)</option>
                  <option value="Examination Officer">Examination Officer</option>
                  <option value="Teacher">Teacher (Teaching Staff)</option>
                </select>
              </div>

              {formData.role === 'Teacher' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Link to Registered Teacher *</label>
                  <select
                    value={formData.teacherId}
                    onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    <option value="">-- Choose Teaching Staff --</option>
                    {db.teachers.map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.email})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {editingUser ? 'Password (blank to keep)' : 'Password *'}
                  </label>
                  <input
                    type="password"
                    placeholder={editingUser ? '••••••••' : 'Enter password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Confirm Password {editingUser ? '' : '*'}
                  </label>
                  <input
                    type="password"
                    placeholder="Repeat password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
