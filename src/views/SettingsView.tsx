import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { compressImage } from '../utils/imageCompressor';
import { PWAInstallButton } from '../components/PWAInstallButton';
import {
  Settings,
  Calendar,
  Sliders,
  School,
  Upload,
  CheckCircle2,
  Trash2,
  Save,
  AlertTriangle,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  User,
  Camera,
  Shield,
  Database,
  Cloud,
  RefreshCw,
  Download,
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const {
    db,
    can,
    updateSchoolSettings,
    updateAcademicConfig,
    showToast,
    currentUser,
    changePassword,
    updateProfilePhoto,
    cloudSyncStatus,
    syncWithCloud,
    exportBackup,
    restoreBackup,
    resetDatabase,
  } = useApp();

  // User Profile & Password State
  const userPhotoInputRef = useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // School Profile Form
  const [schoolData, setSchoolData] = useState({
    name: db.school.name,
    motto: db.school.motto,
    address: db.school.address,
    phone: db.school.phone,
    email: db.school.email,
    headTeacherName: db.school.headTeacherName,
    logo: db.school.logo,
    stamp: db.school.stamp,
    signature: db.school.signature,
  });

  // Academic Configuration Form
  const [academicData, setAcademicData] = useState({
    activeYear: db.academicConfig.activeYear,
    activeTerm: db.academicConfig.activeTerm,
    termStartDate: db.academicConfig.termStartDate || '',
    termEndDate: db.academicConfig.termEndDate || '',
    nextTermStartDate: db.academicConfig.nextTermStartDate || '',
    caCalculationMethod: db.academicConfig.caCalculationMethod,
    bestNCount: db.academicConfig.bestNCount || 3,
  });

  const logoInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        restoreBackup(parsed);
      } catch {
        showToast('Invalid JSON database backup file.', 'error');
      }
    };
    reader.readAsText(file);
    if (e.target) e.target.value = '';
  };

  React.useEffect(() => {
    setSchoolData({
      name: db.school.name,
      motto: db.school.motto,
      address: db.school.address,
      phone: db.school.phone,
      email: db.school.email,
      headTeacherName: db.school.headTeacherName,
      logo: db.school.logo,
      stamp: db.school.stamp,
      signature: db.school.signature,
    });
  }, [db.school]);

  React.useEffect(() => {
    setAcademicData({
      activeYear: db.academicConfig.activeYear,
      activeTerm: db.academicConfig.activeTerm,
      termStartDate: db.academicConfig.termStartDate || '',
      termEndDate: db.academicConfig.termEndDate || '',
      nextTermStartDate: db.academicConfig.nextTermStartDate || '',
      caCalculationMethod: db.academicConfig.caCalculationMethod,
      bestNCount: db.academicConfig.bestNCount || 3,
    });
  }, [db.academicConfig]);

  // File Upload Helper
  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logo' | 'stamp' | 'signature'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('Image file size must be less than 10MB.', 'warning');
      return;
    }

    try {
      // Clamping logos & stamps to max 480x480 with transparency support
      const compressed = await compressImage(file, {
        maxWidth: 480,
        maxHeight: 480,
        quality: 0.85,
        preserveTransparency: field !== 'logo',
      });
      setSchoolData(prev => ({ ...prev, [field]: compressed }));
      // Persist directly to DB
      updateSchoolSettings({ [field]: compressed });
      showToast(`${field.toUpperCase()} uploaded and saved persistently.`, 'success');
    } catch (err) {
      console.warn('Failed to compress school asset:', err);
      showToast('Failed to process image.', 'error');
    }
  };

  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchoolSettings(schoolData);
  };

  const handleSaveAcademic = (e: React.FormEvent) => {
    e.preventDefault();
    updateAcademicConfig(academicData);
  };

  const handleUserPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast('Profile photo must be less than 10MB.', 'warning');
      return;
    }
    try {
      const compressed = await compressImage(file, { maxWidth: 320, maxHeight: 320, quality: 0.8 });
      updateProfilePhoto(compressed);
      showToast('Profile photo updated successfully.', 'success');
    } catch (err) {
      console.warn('Failed to process user photo:', err);
      showToast('Failed to process photo.', 'error');
    }
  };

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (currentUser?.password && !currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (!newPassword || newPassword.length < 4) {
      setPasswordError('New password must be at least 4 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    const success = changePassword(currentPassword, newPassword);
    if (success) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Institutional Branding & Academic Configuration
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure school identity, active academic period, and Continuous Assessment calculation logic
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 1: ACADEMIC PERIOD & ASSESSMENT ENGINE */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-900">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Academic Year & Active Term
              </h2>
              <p className="text-xs text-slate-500">
                All teacher marks and continuous assessments belong to this active period
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveAcademic} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Active Academic Year *</label>
                <input
                  type="text"
                  required
                  value={academicData.activeYear}
                  onChange={(e) => setAcademicData({ ...academicData, activeYear: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  placeholder="e.g. 2026"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Active Academic Term *</label>
                <select
                  value={academicData.activeTerm}
                  onChange={(e) => setAcademicData({ ...academicData, activeTerm: e.target.value as 'Term I' | 'Term II' | 'Term III' })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-blue-900"
                >
                  <option value="Term I">Term I</option>
                  <option value="Term II">Term II</option>
                  <option value="Term III">Term III</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Term Start Date</label>
                <input
                  type="date"
                  value={academicData.termStartDate}
                  onChange={(e) => setAcademicData({ ...academicData, termStartDate: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Term End Date</label>
                <input
                  type="date"
                  value={academicData.termEndDate}
                  onChange={(e) => setAcademicData({ ...academicData, termEndDate: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Next Term Start Date (for Report Cards)</label>
              <input
                type="date"
                value={academicData.nextTermStartDate}
                onChange={(e) => setAcademicData({ ...academicData, nextTermStartDate: e.target.value })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              />
            </div>

            {/* CA Calculation Method */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <span className="font-extrabold text-slate-900 text-xs uppercase tracking-wider block">
                Continuous Assessment (CA) Calculation Formula
              </span>
              <p className="text-[11px] text-slate-500">
                Determines how multiple recorded CAs are combined before scaling to the <strong>20% component</strong>:
              </p>

              <div className="space-y-2">
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="caMethod"
                    value="average"
                    checked={academicData.caCalculationMethod === 'average'}
                    onChange={() => setAcademicData({ ...academicData, caCalculationMethod: 'average' })}
                    className="mt-0.5 text-blue-900"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Option A: Simple Average of All CAs</span>
                    <span className="text-[10px] text-slate-500">
                      Sums the percentages of all available CAs and divides by the number of assessments.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="caMethod"
                    value="best_n"
                    checked={academicData.caCalculationMethod === 'best_n'}
                    onChange={() => setAcademicData({ ...academicData, caCalculationMethod: 'best_n' })}
                    className="mt-0.5 text-blue-900"
                  />
                  <div className="flex-1">
                    <span className="font-bold text-slate-900 block">Option B: Best N Continuous Assessments</span>
                    <span className="text-[10px] text-slate-500 block">
                      Selects the learner's top highest scores out of all CAs administered.
                    </span>
                    {academicData.caCalculationMethod === 'best_n' && (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-700">Value of N:</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={academicData.bestNCount}
                          onChange={(e) => setAcademicData({ ...academicData, bestNCount: Number(e.target.value) || 2 })}
                          className="w-16 p-1 bg-white border border-slate-300 rounded font-mono font-bold text-center"
                        />
                        <span className="text-[10px] text-slate-400">e.g. Best 2 or Best 3 CAs</span>
                      </div>
                    )}
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="caMethod"
                    value="weighted"
                    checked={academicData.caCalculationMethod === 'weighted'}
                    onChange={() => setAcademicData({ ...academicData, caCalculationMethod: 'weighted' })}
                    className="mt-0.5 text-blue-900"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Option C: Weighted Average</span>
                    <span className="text-[10px] text-slate-500">
                      Multiplies each CA by its configured weight factor before calculating the 20% contribution.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
              >
                Save Academic Configuration
              </button>
            </div>
          </form>
        </div>

        {/* SECTION 2: INSTITUTIONAL BRANDING (PERSISTENT LOGO, STAMP, SIGNATURE) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-900">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Institutional Identity & Branding
              </h2>
              <p className="text-xs text-slate-500">
                School particulars, logo, official stamp, and authorized signature stored persistently
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveSchool} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">School Full Name *</label>
              <input
                type="text"
                required
                value={schoolData.name}
                onChange={(e) => setSchoolData({ ...schoolData, name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">School Motto</label>
              <input
                type="text"
                value={schoolData.motto}
                onChange={(e) => setSchoolData({ ...schoolData, motto: e.target.value })}
                placeholder="e.g. Strive for Excellence"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs italic"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Postal Address & Location</label>
                <input
                  type="text"
                  value={schoolData.address}
                  onChange={(e) => setSchoolData({ ...schoolData, address: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Official Telephone</label>
                <input
                  type="text"
                  value={schoolData.phone}
                  onChange={(e) => setSchoolData({ ...schoolData, phone: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Official Email</label>
                <input
                  type="email"
                  value={schoolData.email}
                  onChange={(e) => setSchoolData({ ...schoolData, email: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Head Teacher / Principal</label>
                <input
                  type="text"
                  value={schoolData.headTeacherName}
                  onChange={(e) => setSchoolData({ ...schoolData, headTeacherName: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                />
              </div>
            </div>

            {/* Persistent Assets Upload Section: Logo, Stamp, Signature */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <span className="font-extrabold text-slate-900 text-xs uppercase tracking-wider block">
                Official Visual Assets (Stored Persistently)
              </span>

              <div className="grid grid-cols-3 gap-3 text-center">
                {/* School Logo */}
                <div className="p-3 border border-slate-200 rounded-xl bg-slate-50/60 flex flex-col items-center justify-between">
                  <span className="font-bold text-[11px] text-slate-800 block mb-2">School Crest</span>
                  <div className="w-16 h-16 bg-white border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center p-1 shadow-2xs mb-2">
                    {schoolData.logo ? (
                      <img src={schoolData.logo} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <School className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={(e) => handleImageUpload(e, 'logo')}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="px-2 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded text-[10px] font-semibold cursor-pointer"
                    >
                      {schoolData.logo ? 'Change' : 'Upload'}
                    </button>
                    {schoolData.logo && (
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolData(prev => ({ ...prev, logo: '' }));
                          updateSchoolSettings({ logo: '' });
                        }}
                        className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Official Stamp */}
                <div className="p-3 border border-slate-200 rounded-xl bg-slate-50/60 flex flex-col items-center justify-between">
                  <span className="font-bold text-[11px] text-slate-800 block mb-2">Official Stamp</span>
                  <div className="w-16 h-16 bg-white border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center p-1 shadow-2xs mb-2">
                    {schoolData.stamp ? (
                      <img src={schoolData.stamp} alt="Stamp" className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">No Stamp</span>
                    )}
                  </div>
                  <input
                    type="file"
                    ref={stampInputRef}
                    onChange={(e) => handleImageUpload(e, 'stamp')}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => stampInputRef.current?.click()}
                      className="px-2 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded text-[10px] font-semibold cursor-pointer"
                    >
                      {schoolData.stamp ? 'Change' : 'Upload'}
                    </button>
                    {schoolData.stamp && (
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolData(prev => ({ ...prev, stamp: '' }));
                          updateSchoolSettings({ stamp: '' });
                        }}
                        className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Head Teacher Signature */}
                <div className="p-3 border border-slate-200 rounded-xl bg-slate-50/60 flex flex-col items-center justify-between">
                  <span className="font-bold text-[11px] text-slate-800 block mb-2">Head Signature</span>
                  <div className="w-16 h-16 bg-white border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center p-1 shadow-2xs mb-2">
                    {schoolData.signature ? (
                      <img src={schoolData.signature} alt="Signature" className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">No Signature</span>
                    )}
                  </div>
                  <input
                    type="file"
                    ref={signatureInputRef}
                    onChange={(e) => handleImageUpload(e, 'signature')}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => signatureInputRef.current?.click()}
                      className="px-2 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded text-[10px] font-semibold cursor-pointer"
                    >
                      {schoolData.signature ? 'Change' : 'Upload'}
                    </button>
                    {schoolData.signature && (
                      <button
                        type="button"
                        onClick={() => {
                          setSchoolData(prev => ({ ...prev, signature: '' }));
                          updateSchoolSettings({ signature: '' });
                        }}
                        className="px-1.5 py-1 bg-slate-200 text-slate-700 rounded text-[10px] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
              >
                Save Institutional Settings
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* SECTION 3: USER PROFILE & PASSWORD CHANGE */}
      {currentUser && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-900">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                My Profile & Account Security
              </h2>
              <p className="text-xs text-slate-500">
                Manage your user photo, account credentials, and change your password
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* User Photo & Info */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <span className="font-bold text-slate-800 text-xs uppercase tracking-wider block">
                Profile Photo & Personal Info
              </span>

              <div className="flex items-center gap-4">
                <div className="relative group shrink-0">
                  {currentUser.photo ? (
                    <img
                      src={currentUser.photo}
                      alt={currentUser.name}
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-blue-600 shadow-md bg-white"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-900 to-indigo-700 text-white font-black text-2xl flex items-center justify-center border-2 border-blue-200 shadow-md">
                      {currentUser.name?.[0] || 'U'}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => userPhotoInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 p-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl shadow-md border-2 border-white transition-all cursor-pointer"
                    title="Change Photo"
                  >
                    <Camera className="w-3.5 h-3.5 text-amber-300" />
                  </button>
                  <input
                    ref={userPhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUserPhotoUpload}
                    className="hidden"
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-sm truncate">{currentUser.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">
                      {currentUser.role}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-600">@{currentUser.username}</p>
                  <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>

                  <div className="pt-1 flex gap-2">
                    <button
                      type="button"
                      onClick={() => userPhotoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-white px-2.5 py-1 rounded-lg border border-slate-300 shadow-2xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{currentUser.photo ? 'Change Photo' : 'Upload Photo'}</span>
                    </button>
                    {currentUser.photo && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Remove profile photo?')) {
                            updateProfilePhoto('');
                          }
                        }}
                        className="text-[11px] font-bold text-red-600 hover:text-red-800 bg-white px-2.5 py-1 rounded-lg border border-slate-300 shadow-2xs cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password Form */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-bold text-slate-800 text-xs uppercase tracking-wider block mb-3">
                Change Account Password
              </span>

              {passwordError && (
                <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">
                  {passwordError}
                </div>
              )}

              <form onSubmit={handleChangePasswordSubmit} className="space-y-3 text-xs">
                {currentUser.password && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Current Password *</label>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg pr-9 focus:ring-1 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">New Password *</label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 4 characters"
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg pr-9 focus:ring-1 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Confirm New Password *</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-type new password"
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg pr-9 focus:ring-1 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    <span>Update My Password</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: FIREBASE CLOUD DATABASE & PERSISTENCE ENGINE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-900 border border-blue-100">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  Firebase Cloud Database & Local Storage Engine
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  cloudSyncStatus.state === 'synced'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : cloudSyncStatus.state === 'syncing'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}>
                  {cloudSyncStatus.state === 'synced' ? '● Online & Synchronized' : cloudSyncStatus.state === 'syncing' ? '↻ Synchronizing...' : '○ Local / Offline'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Connected to Google Firebase Firestore for real-time multi-device synchronization and high-capacity IndexedDB local caching
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => syncWithCloud()}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncStatus.state === 'syncing' ? 'animate-spin' : ''}`} />
            <span>Sync with Firebase Now</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-slate-500 text-[10px] uppercase">Cloud Project ID</span>
            <p className="font-mono font-bold text-slate-800 text-xs truncate">gen-lang-client-0403140547</p>
            <p className="text-[11px] text-slate-500">Google Cloud Firestore</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-slate-500 text-[10px] uppercase">Database Instance</span>
            <p className="font-mono font-bold text-slate-800 text-xs truncate">ai-studio-schoolmanagement</p>
            <p className="text-[11px] text-slate-500">Live multi-user sync</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="font-bold text-slate-500 text-[10px] uppercase">Local Offline Continuity</span>
            <p className="font-bold text-emerald-700 text-xs">IndexedDB Active (No 5MB limit)</p>
            <p className="text-[11px] text-slate-500">Works offline, syncs when connected</p>
          </div>
        </div>

        {/* PWA Device Installation Card */}
        <PWAInstallButton variant="settings" />

        {/* Database Backup & Disaster Recovery */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h3 className="font-bold text-slate-800 text-xs">Database Snapshot & Disaster Recovery</h3>
            <p className="text-[11px] text-slate-500">
              Download your complete institution database as a portable JSON file or restore from a backup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export JSON Backup</span>
            </button>

            <button
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-600" />
              <span>Restore Backup</span>
            </button>
            <input
              ref={backupFileInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreFile}
              className="hidden"
            />

            {can('users', 'manage') && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Are you sure you want to reset the database? This will revert the system to default clean initial state.')) {
                    resetDatabase();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-xs font-bold border border-red-200 transition-colors cursor-pointer sm:ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                <span>Reset Database</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
