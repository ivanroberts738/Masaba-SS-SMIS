import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  AppDatabase,
  User,
  Teacher,
  Student,
  SchoolClass,
  Subject,
  TeacherAssignment,
  ContinuousAssessment,
  EndOfTermMark,
  SchoolInfo,
  AcademicConfig,
  AuditLog,
  CalculatedStudentResult,
  CalculatedSubjectResult,
  LearnerMarksSavedStatus,
  LearnerPromotionRecord,
  ALevelCombination
} from '../types';
import {
  INITIAL_DATA,
  calculateClassResults,
  calculateSubjectResult,
  STANDARD_DEFAULT_CLASSES,
  STANDARD_DEFAULT_SUBJECTS,
  STANDARD_DEFAULT_COMBINATIONS,
  isClassALevel
} from '../data/initialData';
import {
  saveToIndexedDB,
  loadFromIndexedDB,
  safeSaveToLocalStorage,
  cleanupDeprecatedStorage
} from '../utils/storage';
import {
  pushDatabaseToFirestore,
  fetchDatabaseFromFirestore,
  subscribeToFirestore,
  CloudSyncStatus
} from '../firebase/firestoreSync';
import { testFirestoreConnection } from '../firebase/firebaseConfig';

const STORAGE_KEY = 'smis_academic_db_v6';
const SESSION_KEY = 'smis_current_user_id';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface AppContextType {
  db: AppDatabase;
  currentUser: User | null;
  currentTeacher: Teacher | null;
  toasts: Toast[];
  cloudSyncStatus: CloudSyncStatus;
  syncWithCloud: () => Promise<void>;
  showToast: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;
  can: (resource: string, action?: string) => boolean;
  login: (emailOrUsername: string, password?: string) => boolean;
  logout: () => void;
  switchUser: (userId: string) => void;

  // School & Academic Year Configuration
  updateSchoolInfo: (info: Partial<SchoolInfo>) => void;
  updateSchoolSettings: (info: Partial<SchoolInfo>) => void;
  updateAcademicConfig: (config: Partial<AcademicConfig>) => void;

  // Classes & Streams
  addClass: (cls: Omit<SchoolClass, 'id'>) => void;
  updateClass: (id: string, cls: Partial<SchoolClass>) => void;
  deleteClass: (id: string) => void;
  bulkAddClasses: (classesList: Array<Omit<SchoolClass, 'id'>>) => number;
  seedStandardClasses: () => void;

  // Subjects
  addSubject: (subject: Omit<Subject, 'id'>) => void;
  updateSubject: (id: string, subject: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  seedStandardSubjects: () => void;

  // A-Level Combinations
  addCombination: (comb: Omit<ALevelCombination, 'id'>) => boolean;
  updateCombination: (id: string, comb: Partial<ALevelCombination>) => boolean;
  deleteCombination: (id: string) => void;
  seedStandardCombinations: () => void;

  // Teachers
  addTeacher: (teacher: Omit<Teacher, 'id'>) => void;
  updateTeacher: (id: string, teacher: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;
  bulkAddTeachers: (teachers: Array<Omit<Teacher, 'id'>>) => number;

  // Teacher Allocations
  addAssignment: (assignment: Omit<TeacherAssignment, 'id'>) => boolean;
  deleteAssignment: (id: string) => void;
  toggleAssignment: (id: string) => void;

  // Users & Staff Registration
  addUser: (user: Omit<User, 'id'>) => boolean;
  updateUser: (id: string, user: Partial<User>) => void;
  deleteUser: (id: string) => void;
  changePassword: (oldPassword: string, newPassword: string) => boolean;
  updateProfilePhoto: (photoBase64: string) => void;

  // Students & Learner Admissions
  addStudent: (student: Omit<Student, 'id'>) => Student | null;
  updateStudent: (id: string, student: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  bulkAddStudents: (students: Array<Omit<Student, 'id'>>) => number;
  promoteOrTransferStudent: (
    studentId: string,
    toClass: string,
    toStream: string | undefined,
    action: 'Promotion' | 'Transfer' | 'Stream Transfer' | 'Repetition' | 'Retention'
  ) => boolean;
  bulkPromoteClass: (
    studentIds: string[],
    toClass: string,
    toStream?: string
  ) => number;

  // Continuous Assessment (CA)
  addContinuousAssessment: (ca: Omit<ContinuousAssessment, 'id' | 'scores'>) => ContinuousAssessment;
  updateContinuousAssessment: (id: string, ca: Partial<ContinuousAssessment>) => void;
  deleteContinuousAssessment: (id: string) => void;
  saveCaScore: (caId: string, studentId: string, score: number) => boolean;
  saveBulkCaScores: (caId: string, scores: Record<string, number>) => number;

  // End-of-Term Examination Marks (0 to 80)
  saveEndOfTermMark: (mark: Omit<EndOfTermMark, 'id'>) => boolean;
  saveBulkEndOfTermMarks: (marks: Array<Omit<EndOfTermMark, 'id'>>) => number;

  // Live Automatic Results Processing (Single Source of Truth)
  getClassResults: (className: string, stream?: string, year?: string, term?: string) => CalculatedStudentResult[];
  getStudentTermResults: (studentId: string, year?: string, term?: string) => CalculatedStudentResult | null;
  getLearnerMarksSavedStatus: (studentId: string, year?: string, term?: string) => LearnerMarksSavedStatus | null;

  // Audit Logs & Database Maintenance
  logAudit: (action: string) => void;
  exportBackup: () => void;
  restoreBackup: (importedDb: AppDatabase) => boolean;
  resetDatabase: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => {
    try {
      const keysToCheck = [
        STORAGE_KEY,
        'smis_academic_db_v5',
        'smis_academic_db_v4',
        'smis_academic_db_v3',
        'smis_academic_db_v2',
        'smis_academic_db_v1',
        'smis_academic_db',
        'smis_database',
        'smis_db',
        'smis_data',
        'school_management_db',
      ];
      for (const key of keysToCheck) {
        const stored = localStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            const loadedSchool = {
              ...INITIAL_DATA.school,
              ...(parsed.school || {}),
            };
            if (
              !loadedSchool.name ||
              loadedSchool.name === 'School Management Information System' ||
              loadedSchool.name === 'Hope Ministries Buhugu Living High School'
            ) {
              loadedSchool.name = INITIAL_DATA.school.name;
              loadedSchool.motto = INITIAL_DATA.school.motto;
              loadedSchool.address = INITIAL_DATA.school.address;
              loadedSchool.poBox = INITIAL_DATA.school.poBox;
              loadedSchool.phone = INITIAL_DATA.school.phone;
              loadedSchool.email = INITIAL_DATA.school.email;
              loadedSchool.website = INITIAL_DATA.school.website;
            }
            if (!loadedSchool.logo) {
              loadedSchool.logo = '/masaba_logo.jpg';
            }

            return {
              ...INITIAL_DATA,
              ...parsed,
              school: loadedSchool,
              academicConfig: {
                ...INITIAL_DATA.academicConfig,
                ...(parsed.academicConfig || {}),
              },
              permissions: INITIAL_DATA.permissions,
            };
          }
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved database from localStorage:', e);
    }
    return INITIAL_DATA;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const isExplicitlyLoggedOut = localStorage.getItem('smis_explicit_logout') === 'true';
    if (isExplicitlyLoggedOut) return null;
    const sessionUserId = localStorage.getItem(SESSION_KEY);
    if (sessionUserId) {
      const u = db.users.find(x => x.id === sessionUserId);
      if (u) return u;
    }
    // Default to the first available active user (e.g. Administrator)
    return db.users.find(u => u.status === 'Active') || null;
  });

  const [toasts, setToasts] = useState<Toast[]>([]);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>({
    state: 'syncing',
    lastSyncedAt: null,
  });

  const isRemoteUpdateRef = React.useRef(false);

  // Hydrate from IndexedDB on startup (unlimited storage layer)
  useEffect(() => {
    cleanupDeprecatedStorage(STORAGE_KEY);
    loadFromIndexedDB().then(idbDb => {
      if (idbDb && typeof idbDb === 'object') {
        setDb(prev => {
          const loadedSchool = {
            ...INITIAL_DATA.school,
            ...(idbDb.school || {}),
          };
          if (
            !loadedSchool.name ||
            loadedSchool.name === 'School Management Information System' ||
            loadedSchool.name === 'Hope Ministries Buhugu Living High School'
          ) {
            loadedSchool.name = INITIAL_DATA.school.name;
            loadedSchool.motto = INITIAL_DATA.school.motto;
            loadedSchool.address = INITIAL_DATA.school.address;
            loadedSchool.poBox = INITIAL_DATA.school.poBox;
            loadedSchool.phone = INITIAL_DATA.school.phone;
            loadedSchool.email = INITIAL_DATA.school.email;
            loadedSchool.website = INITIAL_DATA.school.website;
          }
          if (!loadedSchool.logo) {
            loadedSchool.logo = '/masaba_logo.jpg';
          }
          return {
            ...INITIAL_DATA,
            ...prev,
            ...idbDb,
            school: loadedSchool,
            academicConfig: {
              ...INITIAL_DATA.academicConfig,
              ...(idbDb.academicConfig || {}),
            },
            permissions: INITIAL_DATA.permissions,
          };
        });
      }
    });
  }, []);

  // Connect to Firebase Firestore cloud database and subscribe to real-time changes
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    testFirestoreConnection().then(async (isConnected) => {
      if (!isConnected) {
        setCloudSyncStatus({ state: 'offline', lastSyncedAt: null, message: 'Offline mode' });
        return;
      }

      // Check existing cloud database
      try {
        const cloudDb = await fetchDatabaseFromFirestore();
        if (cloudDb && cloudDb.students && Array.isArray(cloudDb.students) && cloudDb.students.length > 0) {
          isRemoteUpdateRef.current = true;
          setDb(prev => ({
            ...prev,
            ...cloudDb,
            school: {
              ...INITIAL_DATA.school,
              ...(cloudDb.school || {}),
            }
          }));
          saveToIndexedDB(cloudDb);
          safeSaveToLocalStorage(STORAGE_KEY, cloudDb);
          setCloudSyncStatus({ state: 'synced', lastSyncedAt: new Date() });
        } else {
          // Cloud database empty; push current database to seed it
          const pushed = await pushDatabaseToFirestore(db);
          setCloudSyncStatus({
            state: pushed ? 'synced' : 'offline',
            lastSyncedAt: pushed ? new Date() : null,
          });
        }
      } catch (err) {
        console.warn('Initial Firestore sync error:', err);
      }

      // Subscribe to real-time sync from Firestore
      unsubscribe = subscribeToFirestore((remoteDb) => {
        if (remoteDb && remoteDb.students && Array.isArray(remoteDb.students)) {
          isRemoteUpdateRef.current = true;
          setDb(prev => ({
            ...prev,
            ...remoteDb,
            school: {
              ...INITIAL_DATA.school,
              ...(remoteDb.school || {}),
            }
          }));
          saveToIndexedDB(remoteDb);
          safeSaveToLocalStorage(STORAGE_KEY, remoteDb);
          setCloudSyncStatus({ state: 'synced', lastSyncedAt: new Date() });
        }
      });
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Persist DB changes to IndexedDB, safe LocalStorage, and automatically sync to Firebase Firestore
  useEffect(() => {
    saveToIndexedDB(db);
    safeSaveToLocalStorage(STORAGE_KEY, db);

    // If change was triggered by incoming Firestore real-time snapshot, avoid echoing back
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    setCloudSyncStatus(prev => ({ ...prev, state: 'syncing' }));
    const debounceTimer = setTimeout(async () => {
      const pushed = await pushDatabaseToFirestore(db);
      if (pushed) {
        setCloudSyncStatus({ state: 'synced', lastSyncedAt: new Date() });
      } else {
        setCloudSyncStatus(prev => ({ ...prev, state: 'offline' }));
      }
    }, 1500);

    return () => clearTimeout(debounceTimer);
  }, [db]);

  const syncWithCloud = async () => {
    setCloudSyncStatus(prev => ({ ...prev, state: 'syncing' }));
    const pushed = await pushDatabaseToFirestore(db);
    if (pushed) {
      setCloudSyncStatus({ state: 'synced', lastSyncedAt: new Date() });
      showToast('Cloud database synchronized successfully with Firebase.', 'success');
    } else {
      setCloudSyncStatus(prev => ({ ...prev, state: 'error', message: 'Sync failed' }));
      showToast('Could not sync to Firebase. Changes are safely saved locally.', 'warning');
    }
  };

  // Persist session user
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(SESSION_KEY, currentUser.id);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [currentUser]);

  const showToast = (message: string, type: Toast['type'] = 'info') => {
    const id = Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const currentTeacher = useMemo(() => {
    if (!currentUser) return null;
    return (
      db.teachers.find(t => t.userId === currentUser.id) ||
      db.teachers.find(t => t.id === currentUser.teacherId) ||
      null
    );
  }, [currentUser, db.teachers]);

  const logAudit = (action: string, details?: string) => {
    const now = new Date();
    const newLog: AuditLog = {
      id: 'AUD_' + Date.now().toString(36),
      time: now.toLocaleString(),
      timestamp: now.toISOString(),
      user: currentUser?.name || 'System',
      userName: currentUser?.name || 'System',
      action,
      details: details || action,
    };
    setDb(prev => {
      const updatedAudit = [newLog, ...(prev.audit || [])].slice(0, 200);
      return {
        ...prev,
        audit: updatedAudit,
        auditLogs: updatedAudit,
      };
    });
  };

  // Role-Based Access Control
  const can = (resource: string, action = 'view'): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'Administrator') return true;

    // Report cards: Only DOS, Head Teacher, and Administrator can issue or view report cards
    if (resource === 'reportcards') {
      if (currentUser.role === 'Teacher' || currentUser.role === 'Examination Officer') {
        return false;
      }
      if (currentUser.role === 'DOS' || currentUser.role === 'Head Teacher') {
        return true;
      }
    }

    // Teachers: strictly restricted
    if (currentUser.role === 'Teacher') {
      if (resource === 'reportcards') return false;
      if (resource === 'students') return action === 'view';
      if (resource === 'marks') return ['view', 'create', 'edit', 'import', 'export'].includes(action);
      if (['dashboard', 'results'].includes(resource)) return action === 'view';
      return false;
    }

    // Examination Officer
    if (currentUser.role === 'Examination Officer') {
      if (resource === 'reportcards') return false;
      if (resource === 'students') return action === 'view' || action === 'export';
    }

    const rolePerms = db.permissions[currentUser.role];
    if (!rolePerms) return false;
    if (rolePerms['all'] === 'true') return true;
    const resActions = rolePerms[resource] || '';
    return resActions.split(',').map(s => s.trim()).includes(action);
  };

  // Staff Login
  const login = (emailOrUsername: string, password?: string): boolean => {
    const clean = emailOrUsername.trim().toLowerCase();
    const user = db.users.find(u => {
      if (u.status !== 'Active') return false;
      const uEmail = u.email.toLowerCase();
      const uUsername = u.username.toLowerCase();
      const uPrefix = uEmail.split('@')[0];
      return uEmail === clean || uUsername === clean || uPrefix === clean;
    });

    if (!user) {
      showToast('No active account found with this username or email.', 'error');
      return false;
    }

    // A blank password, or an account without one, never signs in
    if (!password || !user.password || user.password !== password) {
      showToast('Incorrect password entered.', 'error');
      return false;
    }

    localStorage.removeItem('smis_explicit_logout');
    setCurrentUser(user);
    logAudit(`Staff authenticated: ${user.name} (${user.role})`);
    showToast(`Welcome back, ${user.name}!`, 'success');
    return true;
  };

  const logout = () => {
    if (currentUser) {
      logAudit(`User signed out: ${currentUser.name}`);
    }
    localStorage.setItem('smis_explicit_logout', 'true');
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
    showToast('Signed out of the system.', 'info');
  };

  const switchUser = (userId: string) => {
    const u = db.users.find(x => x.id === userId);
    if (u) {
      localStorage.removeItem('smis_explicit_logout');
      setCurrentUser(u);
      logAudit(`Switched active profile to: ${u.name} (${u.role})`);
      showToast(`Switched account to ${u.name} (${u.role})`, 'info');
    }
  };

  // School Profile & Settings
  const updateSchoolInfo = (info: Partial<SchoolInfo>) => {
    setDb(prev => ({
      ...prev,
      school: {
        ...prev.school,
        ...info,
      },
    }));
    logAudit('Updated School Identity Profile and Branding files');
    showToast('School identity and branding updated successfully.', 'success');
  };

  const updateAcademicConfig = (config: Partial<AcademicConfig>) => {
    setDb(prev => ({
      ...prev,
      academicConfig: {
        ...prev.academicConfig,
        ...config,
      },
    }));
    logAudit(`Configured Academic Period: ${config.activeYear || db.academicConfig.activeYear} ${config.activeTerm || db.academicConfig.activeTerm}`);
    showToast('Academic period and assessment calculation rules updated.', 'success');
  };

  // Classes & Streams
  const addClass = (cls: Omit<SchoolClass, 'id'>) => {
    const newClass: SchoolClass = {
      ...cls,
      id: 'C_' + Date.now().toString(36),
    };
    setDb(prev => ({ ...prev, classes: [...prev.classes, newClass] }));
    logAudit(`Configured class: ${newClass.name} (${newClass.level}) with streams [${newClass.streams.join(', ')}]`);
    showToast(`Class ${newClass.name} created.`, 'success');
  };

  const updateClass = (id: string, updated: Partial<SchoolClass>) => {
    setDb(prev => ({
      ...prev,
      classes: prev.classes.map(c => (c.id === id ? { ...c, ...updated } : c)),
    }));
    logAudit(`Updated class: ID ${id}`);
    showToast('Class configuration updated.', 'success');
  };

  const deleteClass = (id: string) => {
    const target = db.classes.find(c => c.id === id);
    setDb(prev => ({
      ...prev,
      classes: prev.classes.filter(c => c.id !== id),
    }));
    logAudit(`Deleted class: ${target?.name || id}`);
    showToast('Class removed.', 'warning');
  };

  const bulkAddClasses = (classesList: Array<Omit<SchoolClass, 'id'>>): number => {
    const newClasses: SchoolClass[] = classesList.map((c, idx) => ({
      ...c,
      id: 'C_' + Date.now().toString(36) + '_' + idx,
    }));
    setDb(prev => {
      const existingNames = new Set(prev.classes.map(x => x.name.toLowerCase()));
      const filtered = newClasses.filter(x => !existingNames.has(x.name.toLowerCase()));
      return {
        ...prev,
        classes: [...prev.classes, ...filtered],
      };
    });
    logAudit(`Imported ${newClasses.length} classes from Excel`);
    showToast(`Successfully registered ${newClasses.length} classes.`, 'success');
    return newClasses.length;
  };

  const seedStandardClasses = () => {
    setDb(prev => {
      const existingNames = new Set(prev.classes.map(c => c.name.toLowerCase()));
      const toAdd = STANDARD_DEFAULT_CLASSES.filter(c => !existingNames.has(c.name.toLowerCase()));
      if (toAdd.length === 0) {
        showToast('Standard classes are already present.', 'info');
        return prev;
      }
      showToast(`Added ${toAdd.length} standard classes (S.1 to S.6).`, 'success');
      logAudit(`Initialized ${toAdd.length} standard classes`);
      return { ...prev, classes: [...prev.classes, ...toAdd] };
    });
  };

  // Subjects
  const addSubject = (subject: Omit<Subject, 'id'>) => {
    const newSub: Subject = {
      ...subject,
      id: 'SUB_' + Date.now().toString(36),
    };
    setDb(prev => ({ ...prev, subjects: [...prev.subjects, newSub] }));
    logAudit(`Added curriculum subject: ${newSub.name} (${newSub.code})`);
    showToast(`Subject ${newSub.name} added.`, 'success');
  };

  const updateSubject = (id: string, updated: Partial<Subject>) => {
    setDb(prev => ({
      ...prev,
      subjects: prev.subjects.map(s => (s.id === id ? { ...s, ...updated } : s)),
    }));
    logAudit(`Updated curriculum subject: ID ${id}`);
    showToast('Subject updated.', 'success');
  };

  const deleteSubject = (id: string) => {
    const target = db.subjects.find(s => s.id === id);
    setDb(prev => ({
      ...prev,
      subjects: prev.subjects.filter(s => s.id !== id),
    }));
    logAudit(`Deleted subject: ${target?.name || id}`);
    showToast('Subject removed.', 'warning');
  };

  const seedStandardSubjects = () => {
    setDb(prev => {
      const existingCodes = new Set(prev.subjects.map(s => s.code.toLowerCase()));
      const toAdd = STANDARD_DEFAULT_SUBJECTS.filter(s => !existingCodes.has(s.code.toLowerCase()));
      if (toAdd.length === 0) {
        showToast('Standard curriculum subjects are already configured.', 'info');
        return prev;
      }
      showToast(`Added ${toAdd.length} standard curriculum subjects.`, 'success');
      logAudit(`Initialized ${toAdd.length} curriculum subjects`);
      return { ...prev, subjects: [...prev.subjects, ...toAdd] };
    });
  };

  // A-Level Combinations Management
  const addCombination = (combData: Omit<ALevelCombination, 'id'>): boolean => {
    if (!combData.principals || combData.principals.length !== 3) {
      showToast('An A-Level combination must contain exactly 3 principal subjects.', 'error');
      return false;
    }
    const uniquePrincipals = new Set(combData.principals.map(p => p.trim().toLowerCase()));
    if (uniquePrincipals.size !== 3) {
      showToast('Principal subjects must be 3 distinct subjects.', 'error');
      return false;
    }
    if (
      combData.subsidiary !== 'Subsidiary ICT' &&
      combData.subsidiary !== 'Subsidiary Mathematics'
    ) {
      showToast('Optional subsidiary must be either Subsidiary ICT or Subsidiary Mathematics.', 'error');
      return false;
    }
    const codeClean = combData.code.trim().toUpperCase();
    if (!codeClean) {
      showToast('Combination code is required.', 'error');
      return false;
    }
    if (db.combinations.some(c => c.code.toUpperCase() === codeClean)) {
      showToast(`Combination code "${codeClean}" already exists.`, 'error');
      return false;
    }

    const newComb: ALevelCombination = {
      ...combData,
      id: 'COMB_' + Date.now().toString(36),
      code: codeClean,
      status: combData.status || 'Active',
    };

    setDb(prev => ({
      ...prev,
      combinations: [...prev.combinations, newComb],
    }));

    logAudit(`Created A-Level combination: ${newComb.code} (${newComb.principals.join(', ')} + ${newComb.subsidiary})`);
    showToast(`Combination ${newComb.code} created successfully.`, 'success');
    return true;
  };

  const updateCombination = (id: string, updated: Partial<ALevelCombination>): boolean => {
    if (updated.principals && updated.principals.length !== 3) {
      showToast('Combination must have exactly 3 principal subjects.', 'error');
      return false;
    }
    if (updated.code) {
      const codeClean = updated.code.trim().toUpperCase();
      const conflict = db.combinations.some(c => c.id !== id && c.code.toUpperCase() === codeClean);
      if (conflict) {
        showToast(`Combination code "${codeClean}" already exists.`, 'error');
        return false;
      }
    }

    setDb(prev => ({
      ...prev,
      combinations: prev.combinations.map(c => (c.id === id ? { ...c, ...updated } : c)),
      students: updated.code
        ? prev.students.map(s => (s.combinationId === id ? { ...s, combinationCode: updated.code } : s))
        : prev.students,
    }));

    logAudit(`Updated A-Level combination: ID ${id}`);
    showToast('A-Level combination updated.', 'success');
    return true;
  };

  const deleteCombination = (id: string) => {
    const target = db.combinations.find(c => c.id === id);
    setDb(prev => ({
      ...prev,
      combinations: prev.combinations.filter(c => c.id !== id),
      students: prev.students.map(s =>
        s.combinationId === id ? { ...s, combinationId: undefined, combinationCode: undefined } : s
      ),
    }));

    logAudit(`Deleted A-Level combination: ${target?.code || id}`);
    showToast('A-Level combination removed.', 'warning');
  };

  const seedStandardCombinations = () => {
    setDb(prev => {
      const existingCodes = new Set(prev.combinations.map(c => c.code.toUpperCase()));
      const toAdd = STANDARD_DEFAULT_COMBINATIONS.filter(c => !existingCodes.has(c.code.toUpperCase()));
      if (toAdd.length === 0) {
        showToast('Standard A-Level combinations are already configured.', 'info');
        return prev;
      }
      showToast(`Added ${toAdd.length} standard A-Level combinations.`, 'success');
      logAudit(`Initialized ${toAdd.length} standard A-Level combinations`);
      return { ...prev, combinations: [...prev.combinations, ...toAdd] };
    });
  };

  // Teachers
  const addTeacher = (teacher: Omit<Teacher, 'id'>) => {
    const newTeacher: Teacher = {
      ...teacher,
      id: 'T_' + Date.now().toString(36),
    };
    setDb(prev => ({ ...prev, teachers: [...prev.teachers, newTeacher] }));
    logAudit(`Registered teacher: ${newTeacher.name}`);
    showToast(`Teacher ${newTeacher.name} registered.`, 'success');
  };

  const updateTeacher = (id: string, updated: Partial<Teacher>) => {
    setDb(prev => ({
      ...prev,
      teachers: prev.teachers.map(t => (t.id === id ? { ...t, ...updated } : t)),
    }));
    logAudit(`Updated teacher profile: ID ${id}`);
    showToast('Teacher profile updated.', 'success');
  };

  const deleteTeacher = (id: string) => {
    const target = db.teachers.find(t => t.id === id);
    setDb(prev => ({
      ...prev,
      teachers: prev.teachers.filter(t => t.id !== id),
      assignments: prev.assignments.filter(a => a.teacherId !== id),
      users: prev.users.map(u => (u.teacherId === id ? { ...u, teacherId: null } : u)),
    }));
    logAudit(`Deleted teacher profile: ${target?.name || id}`);
    showToast('Teacher record deleted.', 'warning');
  };

  const bulkAddTeachers = (teachersList: Array<Omit<Teacher, 'id'>>): number => {
    const newRecords: Teacher[] = teachersList.map((t, idx) => ({
      ...t,
      id: 'T_' + Date.now().toString(36) + '_' + idx,
    }));
    setDb(prev => ({
      ...prev,
      teachers: [...prev.teachers, ...newRecords],
    }));
    logAudit(`Imported ${newRecords.length} teachers from Excel`);
    showToast(`Successfully registered ${newRecords.length} teachers.`, 'success');
    return newRecords.length;
  };

  // Teacher Allocations
  const addAssignment = (assignment: Omit<TeacherAssignment, 'id'>): boolean => {
    const exists = db.assignments.some(
      a =>
        a.status === 'Active' &&
        a.teacherId === assignment.teacherId &&
        a.academicYear === assignment.academicYear &&
        a.term === assignment.term &&
        a.className === assignment.className &&
        a.stream === assignment.stream &&
        a.subject.toLowerCase() === assignment.subject.toLowerCase()
    );

    if (exists) {
      showToast('This teacher already has an active assignment for this class, stream & subject in this term.', 'error');
      return false;
    }

    const newAssignment: TeacherAssignment = {
      ...assignment,
      id: 'A_' + Date.now().toString(36),
    };
    setDb(prev => ({ ...prev, assignments: [...prev.assignments, newAssignment] }));
    const teacher = db.teachers.find(t => t.id === assignment.teacherId);
    logAudit(`Allocated teacher ${teacher?.name} to ${assignment.className} (${assignment.stream}) - ${assignment.subject} for ${assignment.academicYear} ${assignment.term}`);
    showToast('Teaching allocation saved.', 'success');
    return true;
  };

  const deleteAssignment = (id: string) => {
    setDb(prev => ({
      ...prev,
      assignments: prev.assignments.filter(a => a.id !== id),
    }));
    logAudit(`Removed teaching allocation: ID ${id}`);
    showToast('Teaching allocation removed.', 'warning');
  };

  const toggleAssignment = (id: string) => {
    setDb(prev => ({
      ...prev,
      assignments: prev.assignments.map(a =>
        a.id === id ? { ...a, status: a.status === 'Active' ? 'Inactive' : 'Active' } : a
      ),
    }));
    showToast('Assignment status updated.', 'info');
  };

  // Users & Staff Registration (with Email validation and uniqueness)
  const addUser = (userData: Omit<User, 'id'>): boolean => {
    const emailClean = userData.email.trim().toLowerCase();
    const usernameClean = userData.username.trim().toLowerCase();

    // Enforce email uniqueness
    const emailExists = db.users.some(u => u.email.toLowerCase() === emailClean);
    if (emailExists) {
      showToast(`A user with email "${userData.email}" is already registered.`, 'error');
      return false;
    }

    // Enforce username uniqueness
    const usernameExists = db.users.some(u => u.username.toLowerCase() === usernameClean);
    if (usernameExists) {
      showToast(`Username "@${userData.username}" is already in use.`, 'error');
      return false;
    }

    const newUser: User = {
      ...userData,
      id: 'U_' + Date.now().toString(36),
    };

    setDb(prev => {
      // If linked to teacher, sync teacher userId
      const updatedTeachers = prev.teachers.map(t =>
        newUser.teacherId && t.id === newUser.teacherId ? { ...t, userId: newUser.id } : t
      );
      return {
        ...prev,
        users: [...prev.users, newUser],
        teachers: updatedTeachers,
      };
    });

    logAudit(`Registered user account: ${newUser.name} (@${newUser.username}) [${newUser.role}] with email ${newUser.email}`);
    showToast(`User account for ${newUser.name} created.`, 'success');
    return true;
  };

  const updateUser = (id: string, updated: Partial<User>) => {
    // Check email uniqueness if email is changed
    if (updated.email) {
      const emailClean = updated.email.trim().toLowerCase();
      const conflict = db.users.some(u => u.id !== id && u.email.toLowerCase() === emailClean);
      if (conflict) {
        showToast(`Email "${updated.email}" is already taken by another account.`, 'error');
        return;
      }
    }

    setDb(prev => {
      const updatedUsers = prev.users.map(u => (u.id === id ? { ...u, ...updated } : u));
      const updatedTeachers = prev.teachers.map(t => {
        if (updated.teacherId && t.id === updated.teacherId) {
          return { ...t, userId: id };
        }
        if (t.userId === id && updated.teacherId !== undefined && t.id !== updated.teacherId) {
          return { ...t, userId: null };
        }
        return t;
      });
      return { ...prev, users: updatedUsers, teachers: updatedTeachers };
    });

    if (currentUser?.id === id) {
      setCurrentUser(prev => (prev ? { ...prev, ...updated } : null));
    }

    logAudit(`Updated user account: ID ${id}`);
    showToast('User account updated.', 'success');
  };

  const changePassword = (oldPassword: string, newPassword: string): boolean => {
    if (!currentUser) return false;

    // Verify current password if user account has a password
    if (currentUser.password && currentUser.password !== oldPassword) {
      showToast('Current password does not match.', 'error');
      return false;
    }

    if (!newPassword || newPassword.trim().length < 4) {
      showToast('New password must be at least 4 characters long.', 'error');
      return false;
    }

    setDb(prev => ({
      ...prev,
      users: prev.users.map(u => (u.id === currentUser.id ? { ...u, password: newPassword } : u)),
    }));

    setCurrentUser(prev => (prev ? { ...prev, password: newPassword } : null));
    logAudit(`User "${currentUser.name}" (@${currentUser.username}) changed their password`);
    showToast('Your password has been changed successfully.', 'success');
    return true;
  };

  const updateProfilePhoto = (photoBase64: string) => {
    if (!currentUser) return;

    setDb(prev => ({
      ...prev,
      users: prev.users.map(u => (u.id === currentUser.id ? { ...u, photo: photoBase64 } : u)),
      teachers: prev.teachers.map(t =>
        currentUser.teacherId && t.id === currentUser.teacherId ? { ...t, photo: photoBase64 } : t
      ),
    }));

    setCurrentUser(prev => (prev ? { ...prev, photo: photoBase64 } : null));
    logAudit(`User "${currentUser.name}" updated their profile photo`);
    showToast('Profile photo updated successfully.', 'success');
  };

  const deleteUser = (id: string) => {
    if (currentUser?.id === id) {
      showToast('You cannot delete your own active session account.', 'error');
      return;
    }
    const target = db.users.find(u => u.id === id);
    setDb(prev => ({
      ...prev,
      users: prev.users.filter(u => u.id !== id),
      teachers: prev.teachers.map(t => (t.userId === id ? { ...t, userId: null } : t)),
    }));
    logAudit(`Deleted user account: ${target?.name || id}`);
    showToast('User account deleted.', 'warning');
  };

  // Students & Learner Admissions
  const addStudent = (studentData: Omit<Student, 'id'>): Student | null => {
    const admClean = studentData.admission.trim().toLowerCase();
    const admExists = db.students.some(s => s.admission.toLowerCase() === admClean);
    if (admExists) {
      showToast(`Admission number "${studentData.admission}" is already assigned to another learner.`, 'error');
      return null;
    }

    const newStudent: Student = {
      ...studentData,
      id: 'S_' + Date.now().toString(36),
    };

    setDb(prev => ({
      ...prev,
      students: [newStudent, ...prev.students],
    }));

    logAudit(`Enrolled student: ${newStudent.name} (${newStudent.admission}) into ${newStudent.className} ${newStudent.stream}`);
    showToast(`Learner ${newStudent.name} registered.`, 'success');
    return newStudent;
  };

  const updateStudent = (id: string, updated: Partial<Student>) => {
    if (updated.admission) {
      const admClean = updated.admission.trim().toLowerCase();
      const conflict = db.students.some(s => s.id !== id && s.admission.toLowerCase() === admClean);
      if (conflict) {
        showToast(`Admission number "${updated.admission}" already belongs to another learner.`, 'error');
        return;
      }
    }

    setDb(prev => ({
      ...prev,
      students: prev.students.map(s => (s.id === id ? { ...s, ...updated } : s)),
    }));
    logAudit(`Updated learner record: ID ${id}`);
    showToast('Student record updated.', 'success');
  };

  const deleteStudent = (id: string) => {
    const target = db.students.find(s => s.id === id);
    setDb(prev => ({
      ...prev,
      students: prev.students.filter(s => s.id !== id),
    }));
    logAudit(`Deleted learner: ${target?.name || id}`);
    showToast('Learner record deleted.', 'warning');
  };

  const bulkAddStudents = (studentsList: Array<Omit<Student, 'id'>>): number => {
    const existingAdmissions = new Set(db.students.map(s => s.admission.toLowerCase().trim()));
    const validToAdd: Student[] = [];

    studentsList.forEach((s, idx) => {
      const admClean = s.admission.toLowerCase().trim();
      if (!existingAdmissions.has(admClean)) {
        existingAdmissions.add(admClean);
        validToAdd.push({
          ...s,
          id: 'S_' + Date.now().toString(36) + '_' + idx,
        });
      }
    });

    if (validToAdd.length === 0) {
      showToast('No new unique students to import.', 'warning');
      return 0;
    }

    setDb(prev => ({
      ...prev,
      students: [...validToAdd, ...prev.students],
    }));

    logAudit(`Imported ${validToAdd.length} students from Excel`);
    showToast(`Successfully registered ${validToAdd.length} students.`, 'success');
    return validToAdd.length;
  };

  /**
   * Promotes or transfers a learner:
   * 1. Actually updates learner's current className and/or stream immediately.
   * 2. Preserves historical assessment records (CAs and exam marks remain associated with their academicYear and term).
   * 3. Appends an audit trail record to promotionHistory.
   */
  const promoteOrTransferStudent = (
    studentId: string,
    toClass: string,
    toStream?: string,
    action: 'Promotion' | 'Transfer' | 'Stream Transfer' | 'Repetition' | 'Retention' = 'Promotion'
  ): boolean => {
    const target = db.students.find(s => s.id === studentId);
    if (!target) {
      showToast('Student not found.', 'error');
      return false;
    }

    const finalStream = toStream || target.stream;

    const historyRecord: LearnerPromotionRecord = {
      id: 'PROM_' + Date.now().toString(36),
      studentId: target.id,
      studentName: target.name,
      admission: target.admission,
      fromYear: db.academicConfig.activeYear,
      fromTerm: db.academicConfig.activeTerm,
      fromClass: target.className,
      fromStream: target.stream,
      toYear: db.academicConfig.activeYear,
      toTerm: db.academicConfig.activeTerm,
      toClass,
      toStream: finalStream,
      date: new Date().toISOString().split('T')[0],
      action: action === 'Retention' ? 'Repetition' : action,
    };

    setDb(prev => ({
      ...prev,
      students: prev.students.map(s =>
        s.id === studentId ? { ...s, className: toClass, stream: finalStream } : s
      ),
      promotionHistory: [historyRecord, ...(prev.promotionHistory || [])],
    }));

    logAudit(`${action}: ${target.name} (${target.admission}) moved from ${target.className} ${target.stream} to ${toClass} ${finalStream}`);
    showToast(`${action} completed: ${target.name} is now in ${toClass} ${finalStream}. Historical results preserved.`, 'success');
    return true;
  };

  const bulkPromoteClass = (
    studentIds: string[],
    toClass: string,
    toStream?: string
  ): number => {
    const updatedIds = new Set(studentIds);
    const newRecords: LearnerPromotionRecord[] = [];

    setDb(prev => {
      const updatedStudents = prev.students.map(s => {
        if (!updatedIds.has(s.id)) return s;
        const targetStream = toStream || s.stream;
        newRecords.push({
          id: 'PROM_' + Date.now().toString(36) + '_' + s.id,
          studentId: s.id,
          studentName: s.name,
          admission: s.admission,
          fromYear: prev.academicConfig.activeYear,
          fromTerm: prev.academicConfig.activeTerm,
          fromClass: s.className,
          fromStream: s.stream,
          toYear: prev.academicConfig.activeYear,
          toTerm: prev.academicConfig.activeTerm,
          toClass,
          toStream: targetStream,
          date: new Date().toISOString().split('T')[0],
          action: 'Promotion',
        });
        return {
          ...s,
          className: toClass,
          stream: targetStream,
        };
      });

      return {
        ...prev,
        students: updatedStudents,
        promotionHistory: [...newRecords, ...(prev.promotionHistory || [])],
      };
    });

    logAudit(`Batch promoted ${studentIds.length} learners to ${toClass}`);
    showToast(`Successfully promoted ${studentIds.length} learners to ${toClass}. Class lists and reports updated immediately.`, 'success');
    return studentIds.length;
  };

  // Continuous Assessment (CA)
  const addContinuousAssessment = (caData: Omit<ContinuousAssessment, 'id' | 'scores'>): ContinuousAssessment => {
    // If user is Teacher, verify allocation
    if (currentUser?.role === 'Teacher') {
      const isAllocated = db.assignments.some(
        a =>
          a.status === 'Active' &&
          a.teacherId === currentTeacher?.id &&
          a.academicYear === caData.academicYear &&
          a.term === caData.term &&
          a.className === caData.className &&
          (a.stream === 'All' || caData.stream === 'All' || a.stream === caData.stream) &&
          a.subject.toLowerCase() === caData.subject.toLowerCase()
      );
      if (!isAllocated) {
        showToast('Unauthorized: You are not assigned to teach this subject/class in this term.', 'error');
        throw new Error('Unauthorized teaching allocation');
      }
    }

    const newCa: ContinuousAssessment = {
      ...caData,
      id: 'CA_' + Date.now().toString(36),
      teacherId: currentTeacher?.id || currentUser?.id,
      scores: {},
    };

    setDb(prev => ({
      ...prev,
      continuousAssessments: [...prev.continuousAssessments, newCa],
    }));

    logAudit(`Added Continuous Assessment: "${newCa.title}" (Max ${newCa.maxMark}) for ${newCa.className} (${newCa.stream}) - ${newCa.subject} [${newCa.academicYear} ${newCa.term}]`);
    showToast(`Continuous Assessment "${newCa.title}" created.`, 'success');
    return newCa;
  };

  const updateContinuousAssessment = (id: string, updated: Partial<ContinuousAssessment>) => {
    setDb(prev => ({
      ...prev,
      continuousAssessments: prev.continuousAssessments.map(ca =>
        ca.id === id ? { ...ca, ...updated } : ca
      ),
    }));
    logAudit(`Updated Continuous Assessment: ID ${id}`);
    showToast('Continuous Assessment updated.', 'success');
  };

  const deleteContinuousAssessment = (id: string) => {
    const target = db.continuousAssessments.find(ca => ca.id === id);
    setDb(prev => ({
      ...prev,
      continuousAssessments: prev.continuousAssessments.filter(ca => ca.id !== id),
    }));
    logAudit(`Deleted Continuous Assessment: ${target?.title || id}`);
    showToast('Continuous Assessment removed.', 'warning');
  };

  const saveCaScore = (caId: string, studentId: string, score: number): boolean => {
    const ca = db.continuousAssessments.find(c => c.id === caId);
    if (!ca) return false;

    // Strict allocation check for teachers
    if (currentUser?.role === 'Teacher') {
      const isAllocated = db.assignments.some(
        a =>
          a.status === 'Active' &&
          a.teacherId === currentTeacher?.id &&
          a.academicYear === ca.academicYear &&
          a.term === ca.term &&
          a.className === ca.className &&
          (a.stream === 'All' || ca.stream === 'All' || a.stream === ca.stream) &&
          a.subject.toLowerCase() === ca.subject.toLowerCase()
      );
      if (!isAllocated) {
        showToast('Unauthorized: You are not assigned to record marks for this subject/class.', 'error');
        return false;
      }
    }

    if (score < 0 || score > ca.maxMark) {
      showToast(`Score must be between 0 and maximum mark of ${ca.maxMark}.`, 'error');
      return false;
    }

    setDb(prev => ({
      ...prev,
      continuousAssessments: prev.continuousAssessments.map(c =>
        c.id === caId
          ? {
              ...c,
              scores: {
                ...c.scores,
                [studentId]: score,
              },
            }
          : c
      ),
    }));
    return true;
  };

  const saveBulkCaScores = (caId: string, scores: Record<string, number>): number => {
    const ca = db.continuousAssessments.find(c => c.id === caId);
    if (!ca) return 0;

    // Strict allocation check for teachers
    if (currentUser?.role === 'Teacher') {
      const isAllocated = db.assignments.some(
        a =>
          a.status === 'Active' &&
          a.teacherId === currentTeacher?.id &&
          a.academicYear === ca.academicYear &&
          a.term === ca.term &&
          a.className === ca.className &&
          (a.stream === 'All' || ca.stream === 'All' || a.stream === ca.stream) &&
          a.subject.toLowerCase() === ca.subject.toLowerCase()
      );
      if (!isAllocated) {
        showToast('Unauthorized: You are not assigned to record marks for this subject/class.', 'error');
        return 0;
      }
    }

    let validCount = 0;
    const cleanScores: Record<string, number> = {};

    Object.entries(scores).forEach(([stId, sc]) => {
      if (typeof sc === 'number' && !isNaN(sc) && sc >= 0 && sc <= ca.maxMark) {
        cleanScores[stId] = sc;
        validCount++;
      }
    });

    setDb(prev => ({
      ...prev,
      continuousAssessments: prev.continuousAssessments.map(c =>
        c.id === caId
          ? {
              ...c,
              scores: {
                ...c.scores,
                ...cleanScores,
              },
            }
          : c
      ),
    }));

    logAudit(`Recorded CA scores for ${validCount} learners in "${ca.title}"`);
    showToast(`Saved scores for ${validCount} learners in "${ca.title}". CA /20 recalculated.`, 'success');
    return validCount;
  };

  // End-of-Term Examination Marks (0 to 80 strictly)
  const saveEndOfTermMark = (markData: Omit<EndOfTermMark, 'id'>): boolean => {
    // Validate bounds: 0 <= score <= 80
    if (typeof markData.score !== 'number' || isNaN(markData.score) || markData.score < 0 || markData.score > 80) {
      showToast(`Invalid Examination Mark: ${markData.score}. End-of-Term Examination marks must be between 0 and 80.`, 'error');
      return false;
    }

    // If teacher, check allocation
    if (currentUser?.role === 'Teacher') {
      const isAllocated = db.assignments.some(
        a =>
          a.status === 'Active' &&
          a.teacherId === currentTeacher?.id &&
          a.academicYear === markData.academicYear &&
          a.term === markData.term &&
          a.className === markData.className &&
          (a.stream === 'All' || markData.stream === 'All' || a.stream === markData.stream) &&
          a.subject.toLowerCase() === markData.subject.toLowerCase()
      );
      if (!isAllocated) {
        showToast('Unauthorized: You are not assigned to record marks for this subject/class.', 'error');
        return false;
      }
    }

    setDb(prev => {
      const existingIdx = prev.endOfTermMarks.findIndex(
        m =>
          m.academicYear === markData.academicYear &&
          m.term === markData.term &&
          m.className === markData.className &&
          m.subject.toLowerCase() === markData.subject.toLowerCase() &&
          m.studentId === markData.studentId
      );

      const recordToSave: EndOfTermMark = {
        ...markData,
        id: existingIdx >= 0 ? prev.endOfTermMarks[existingIdx].id : 'EOT_' + Date.now().toString(36),
        enteredBy: currentUser?.name,
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        const updated = [...prev.endOfTermMarks];
        updated[existingIdx] = recordToSave;
        return { ...prev, endOfTermMarks: updated };
      } else {
        return { ...prev, endOfTermMarks: [...prev.endOfTermMarks, recordToSave] };
      }
    });

    logAudit(`Recorded End-of-Term Exam mark for learner ${markData.studentId} in ${markData.subject} (${markData.score}/80)`);
    showToast('End-of-Term mark saved. Final result /100 automatically recalculated.', 'success');
    return true;
  };

  const saveBulkEndOfTermMarks = (marksList: Array<Omit<EndOfTermMark, 'id'>>): number => {
    let savedCount = 0;
    const now = new Date().toISOString();

    setDb(prev => {
      let currentMarks = [...prev.endOfTermMarks];

      for (const item of marksList) {
        if (typeof item.score !== 'number' || isNaN(item.score) || item.score < 0 || item.score > 80) {
          continue; // skip invalid scores
        }

        const idx = currentMarks.findIndex(
          m =>
            m.academicYear === item.academicYear &&
            m.term === item.term &&
            m.className === item.className &&
            m.subject.toLowerCase() === item.subject.toLowerCase() &&
            m.studentId === item.studentId
        );

        if (idx >= 0) {
          currentMarks[idx] = {
            ...currentMarks[idx],
            ...item,
            enteredBy: currentUser?.name,
            updatedAt: now,
          };
        } else {
          currentMarks.push({
            ...item,
            id: 'EOT_' + Date.now().toString(36) + '_' + savedCount,
            enteredBy: currentUser?.name,
            updatedAt: now,
          });
        }
        savedCount++;
      }

      return { ...prev, endOfTermMarks: currentMarks };
    });

    logAudit(`Bulk recorded ${savedCount} End-of-Term examination marks`);
    showToast(`Successfully saved ${savedCount} End-of-Term marks. Final subject scores /100 and rankings recalculated.`, 'success');
    return savedCount;
  };

  // Live Automatic Results Processing (Single Source of Truth)
  const getClassResults = (
    className: string,
    stream?: string,
    year?: string,
    term?: string
  ): CalculatedStudentResult[] => {
    const yr = year || db.academicConfig.activeYear;
    const tm = term || db.academicConfig.activeTerm;

    const clsObj = db.classes.find(c => c.name === className);
    const subjectsInLevel = db.subjects
      .filter(s => !clsObj || s.level === clsObj.level)
      .map(s => ({ name: s.name, type: s.type }));

    return calculateClassResults(
      db.students,
      subjectsInLevel,
      yr,
      tm,
      className,
      stream || 'All',
      db.continuousAssessments,
      db.endOfTermMarks,
      db.academicConfig.caCalculationMethod,
      db.academicConfig.bestNCount,
      db.combinations
    );
  };

  const getStudentTermResults = (
    studentId: string,
    year?: string,
    term?: string
  ): CalculatedStudentResult | null => {
    const student = db.students.find(s => s.id === studentId);
    if (!student) return null;

    const classResults = getClassResults(student.className, student.stream, year, term);
    return classResults.find(r => r.student.id === studentId) || null;
  };

  const getLearnerMarksSavedStatus = (
    studentId: string,
    year?: string,
    term?: string
  ): LearnerMarksSavedStatus | null => {
    const student = db.students.find(s => s.id === studentId);
    if (!student) return null;

    const yr = year || db.academicConfig.activeYear;
    const tm = term || db.academicConfig.activeTerm;

    const clsObj = db.classes.find(c => c.name === student.className);
    const isALevel = clsObj?.level === 'A-Level' || isClassALevel(student.className);

    let applicableSubjects: Array<{ name: string; type?: 'General' | 'Principal' | 'Subsidiary' }> = [];
    if (isALevel) {
      const studentComb = db.combinations.find(
        c => c.id === student.combinationId || c.code === student.combinationCode
      );
      if (studentComb) {
        // Exactly 5 subjects: 3 Principals + 1 Optional Subsidiary + Compulsory General Paper
        applicableSubjects = [
          { name: studentComb.principals[0], type: 'Principal' },
          { name: studentComb.principals[1], type: 'Principal' },
          { name: studentComb.principals[2], type: 'Principal' },
          { name: studentComb.subsidiary, type: 'Subsidiary' },
          { name: 'General Paper', type: 'Subsidiary' },
        ];
      } else {
        applicableSubjects = db.subjects.filter(s => s.level === 'A-Level').map(s => ({ name: s.name, type: s.type }));
        if (!applicableSubjects.some(s => s.name.toLowerCase().includes('general paper'))) {
          applicableSubjects.push({ name: 'General Paper', type: 'Subsidiary' });
        }
      }
    } else {
      applicableSubjects = db.subjects.filter(s => !clsObj || s.level === clsObj.level).map(s => ({ name: s.name, type: s.type }));
    }

    const savedSubjects: LearnerMarksSavedStatus['savedSubjects'] = [];
    const pendingSubjects: string[] = [];

    for (const sub of applicableSubjects) {
      const res = calculateSubjectResult(
        student.id,
        sub.name,
        yr,
        tm,
        student.className,
        student.stream,
        db.continuousAssessments,
        db.endOfTermMarks,
        db.academicConfig.caCalculationMethod,
        db.academicConfig.bestNCount,
        sub.type
      );

      if (res.hasAnyMarkSaved) {
        savedSubjects.push({
          subjectName: sub.name,
          hasCa: res.hasCaSaved,
          hasExam: res.hasExamSaved,
          finalMark: res.finalMark,
          grade: res.grade,
          points: res.points,
        });
      } else {
        pendingSubjects.push(sub.name);
      }
    }

    const savedCount = savedSubjects.length;
    const totalCount = applicableSubjects.length;
    const status: LearnerMarksSavedStatus['status'] =
      savedCount === 0 ? 'No Marks' : savedCount === totalCount ? 'Complete' : 'Partial';

    return {
      studentId: student.id,
      studentName: student.name,
      admission: student.admission,
      className: student.className,
      stream: student.stream,
      totalApplicableSubjects: totalCount,
      savedSubjectsCount: savedCount,
      savedSubjects,
      pendingSubjects,
      status,
    };
  };

  // System Backup & Reset
  const exportBackup = () => {
    const jsonStr = JSON.stringify(db, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smis_backup_${db.academicConfig.activeYear}_${db.academicConfig.activeTerm.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logAudit('Exported database backup JSON');
    showToast('Database backup downloaded.', 'success');
  };

  const restoreBackup = (importedDb: AppDatabase): boolean => {
    try {
      if (!importedDb || !importedDb.academicConfig || !Array.isArray(importedDb.students)) {
        showToast('Invalid backup file: Essential database collections missing.', 'error');
        return false;
      }
      setDb(importedDb);
      saveToIndexedDB(importedDb);
      safeSaveToLocalStorage(STORAGE_KEY, importedDb);
      logAudit(`Restored system database backup (${importedDb.students.length} students, ${importedDb.continuousAssessments.length} CAs, ${importedDb.endOfTermMarks.length} exam marks)`);
      showToast('Database successfully restored from backup.', 'success');
      return true;
    } catch {
      showToast('Failed to restore database from file.', 'error');
      return false;
    }
  };

  const resetDatabase = () => {
    setDb(INITIAL_DATA);
    saveToIndexedDB(INITIAL_DATA);
    safeSaveToLocalStorage(STORAGE_KEY, INITIAL_DATA);
    logAudit('System database reset to clean empty state');
    showToast('System database reset to clean unconfigured state.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        currentTeacher,
        toasts,
        cloudSyncStatus,
        syncWithCloud,
        showToast,
        dismissToast,
        can,
        login,
        logout,
        switchUser,
        updateSchoolInfo,
        updateSchoolSettings: updateSchoolInfo,
        updateAcademicConfig,
        addClass,
        updateClass,
        deleteClass,
        bulkAddClasses,
        seedStandardClasses,
        addSubject,
        updateSubject,
        deleteSubject,
        seedStandardSubjects,
        addCombination,
        updateCombination,
        deleteCombination,
        seedStandardCombinations,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        bulkAddTeachers,
        addAssignment,
        deleteAssignment,
        toggleAssignment,
        addUser,
        updateUser,
        deleteUser,
        changePassword,
        updateProfilePhoto,
        addStudent,
        updateStudent,
        deleteStudent,
        bulkAddStudents,
        promoteOrTransferStudent,
        bulkPromoteClass,
        addContinuousAssessment,
        updateContinuousAssessment,
        deleteContinuousAssessment,
        saveCaScore,
        saveBulkCaScores,
        saveEndOfTermMark,
        saveBulkEndOfTermMarks,
        getClassResults,
        getStudentTermResults,
        getLearnerMarksSavedStatus,
        logAudit,
        exportBackup,
        restoreBackup,
        resetDatabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
