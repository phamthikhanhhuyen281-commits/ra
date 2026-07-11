import React, { useState, useEffect } from 'react';
import { 
  getStoredUsers, saveUsers, getStoredClasses, saveClasses, 
  getStoredExams, saveExams, getStoredAssignments, saveAssignments, 
  getStoredSettings, saveSettings, getAdminStats,
  getStoredSecurityLogs, addSecurityLog,
  getStoredNotifications, saveNotifications, formatNotificationTime
} from './data/mockData';
import { User, Class, Exam, Assignment, CenterSettings, RouteType, ExamType, AppNotification, Role } from './types';
import { Language, translations } from './data/translations';

// Components
import LoginForm from './components/auth/LoginForm';
import RegisterForm from './components/auth/RegisterForm';
import PermissionTable from './components/owner/PermissionTable';
import OwnerSettings from './components/owner/OwnerSettings';
import OwnerUserTable from './components/owner/OwnerUserTable';
import RoleModal from './components/owner/RoleModal';
import OwnerSidebar from './components/owner/OwnerSidebar';
import AdminSidebar from './components/admin/AdminSidebar';
import AdminHeader from './components/admin/AdminHeader';
import StatCard from './components/admin/StatCard';
import ExamCard from './components/admin/ExamCard';
import ClassCard from './components/admin/ClassCard';
import DataTable from './components/admin/DataTable';
import ChartCard from './components/admin/ChartCard';
import AssignmentCard from './components/admin/AssignmentCard';
import StudentPortal from './components/student/StudentPortal';

// Icons
import { 
  Users, School, BookOpen, Clock, AlertTriangle, Key, 
  Plus, Search, HelpCircle, ShieldAlert, Settings, FileText,
  UserCheck, ShieldCheck, Mail, Phone, Calendar, ArrowRight, X, ChevronRight, CheckCircle2, Lock, Unlock, Ban
} from 'lucide-react';

export default function App() {
  // Sync core lists
  const [users, setUsers] = useState<User[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [settings, setSettings] = useState<CenterSettings | null>(null);

  // Theme & Language
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [language, setLanguage] = useState<Language>('vi');

  // Core Notifications List (loaded/saved dynamically via localStorage)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const getActiveNotifications = () => {
    if (!currentUser) return [];
    const filtered = notifications.filter(n => {
      // If targeted to a specific userId, check if it matches
      if (n.userId && n.userId !== currentUser.id) return false;
      // If targeted to a role, check if it matches
      if (n.role && n.role !== currentUser.role) return false;
      return true;
    });

    // Format times dynamically to make sure they are always true and relative!
    return filtered.map(n => ({
      ...n,
      timeVi: formatNotificationTime(n.createdAt, 'vi'),
      timeEn: formatNotificationTime(n.createdAt, 'en')
    }));
  };

  const handleMarkAllRead = () => {
    if (!currentUser) return;
    const updated = notifications.map(n => {
      const isTarget = (!n.userId || n.userId === currentUser.id) && (!n.role || n.role === currentUser.role);
      return isTarget ? { ...n, isRead: true } : n;
    });
    setNotifications(updated);
    saveNotifications(updated);
  };

  const handleClearNotifications = () => {
    if (!currentUser) return;
    // Keep notifications for other roles/users, only clear for current active view
    const updated = notifications.filter(n => {
      const isTarget = (!n.userId || n.userId === currentUser.id) && (!n.role || n.role === currentUser.role);
      return !isTarget;
    });
    setNotifications(updated);
    saveNotifications(updated);
  };

  const handleMarkRead = (id: string) => {
    const updated = notifications.map(n => n.id === id ? { ...n, isRead: true } : n);
    setNotifications(updated);
    saveNotifications(updated);
  };

  // Helper to trigger a real notification in real-time
  const triggerAddNotification = (textVi: string, textEn: string, role?: Role, userId?: string) => {
    const newNotif: AppNotification = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      role,
      userId,
      textVi,
      textEn,
      timeVi: 'Vừa xong',
      timeEn: 'Just now',
      isRead: false,
      createdAt: new Date().toISOString()
    };
    const updated = [newNotif, ...notifications];
    setNotifications(updated);
    saveNotifications(updated);
  };

  // Handle body theme side-effect
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.add('dark-theme');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.remove('dark-theme');
    }
  }, [theme]);

  // Authentication & routing states
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('ielts_current_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [currentRoute, setCurrentRoute] = useState<RouteType>(() => {
    const saved = localStorage.getItem('ielts_current_route');
    return (saved as RouteType) || 'login';
  });

  // Persist currentUser and currentRoute to localStorage so reloads don't log the user out
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('ielts_current_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('ielts_current_user');
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('ielts_current_route', currentRoute);
  }, [currentRoute]);

  // Sub-detail states
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);

  // Class detail TAB choice
  const [classDetailTab, setClassDetailTab] = useState<'members' | 'assignments'>('members');

  // Modal display states
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedUserForRole, setSelectedUserForRole] = useState<User | null>(null);
  const [roleActionType, setRoleActionType] = useState<'grant' | 'revoke' | null>(null);

  // Administrative form modals
  const [showAddClassModal, setShowAddClassModal] = useState(false);
  const [showAddExamModal, setShowAddExamModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showAddStudentToClassModal, setShowAddStudentToClassModal] = useState(false);

  // Input states for administrative creation forms
  const [newClassName, setNewClassName] = useState('');
  const [newClassStatus, setNewClassStatus] = useState<'active' | 'inactive'>('active');

  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamType, setNewExamType] = useState<ExamType>('listening');
  const [newExamDuration, setNewExamDuration] = useState(40);
  const [newExamQuestions, setNewExamQuestions] = useState(40);
  const [newExamStatus, setNewExamStatus] = useState<'published' | 'draft'>('published');

  const [assignExamId, setAssignExamId] = useState('');
  const [assignDeadline, setAssignDeadline] = useState('2026-07-25');
  const [assignNotify, setAssignNotify] = useState(true);

  const [enrollStudentSearch, setEnrollStudentSearch] = useState('');

  const [securityLogs, setSecurityLogs] = useState<any[]>([]);

  // Center settings editing and notification states
  const [isEditingSettings, setIsEditingSettings] = useState(false);
  const [showSettingsSuccess, setShowSettingsSuccess] = useState(false);

  // Loaded once on mount
  useEffect(() => {
    setUsers(getStoredUsers());
    setClasses(getStoredClasses());
    setExams(getStoredExams());
    setAssignments(getStoredAssignments());
    setSettings(getStoredSettings());
    setSecurityLogs(getStoredSecurityLogs());
    setNotifications(getStoredNotifications());
  }, []);

  const triggerAddLog = (action: string, detail: string) => {
    addSecurityLog(action, detail);
    setSecurityLogs(getStoredSecurityLogs());
  };

  // Sync back to local storage whenever states alter
  const updateUsersState = (newUsers: User[]) => {
    setUsers(newUsers);
    saveUsers(newUsers);
  };

  const updateClassesState = (newClasses: Class[]) => {
    setClasses(newClasses);
    saveClasses(newClasses);
  };

  const updateExamsState = (newExams: Exam[]) => {
    setExams(newExams);
    saveExams(newExams);
  };

  const updateAssignmentsState = (newAssignments: Assignment[]) => {
    setAssignments(newAssignments);
    saveAssignments(newAssignments);
  };

  const updateSettingsState = (newSettings: CenterSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  // Auth hooks
  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    // Route appropriately
    if (user.role === 'owner') {
      setCurrentRoute('owner/dashboard');
    } else if (user.role === 'admin') {
      setCurrentRoute('admin/dashboard');
    } else {
      setCurrentRoute('student/dashboard');
    }
  };

  const handleRegisterSuccess = (newStudent: User) => {
    // Save to users list
    const updated = [...users, newStudent];
    updateUsersState(updated);
    
    // Add real, factual notifications
    triggerAddNotification(
      `Chào mừng ${newStudent.name} đã đăng ký tài khoản thành công!`,
      `Welcome ${newStudent.name}! Your student account has been successfully registered.`,
      'student',
      newStudent.id
    );
    triggerAddNotification(
      `👤 Học sinh ${newStudent.name} vừa đăng ký tài khoản.`,
      `👤 Student ${newStudent.name} has registered a new account.`,
      'admin'
    );

    // Automatically log in the registered student
    setCurrentUser(newStudent);
    setCurrentRoute('student/dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentRoute('login');
  };

  // OWNER Permission workflows
  const initiateGrantAdmin = (userId: string) => {
    const userObj = users.find(u => u.id === userId);
    if (userObj) {
      setSelectedUserForRole(userObj);
      setRoleActionType('grant');
      setIsRoleModalOpen(true);
    }
  };

  const initiateRevokeAdmin = (userId: string) => {
    const userObj = users.find(u => u.id === userId);
    if (userObj) {
      setSelectedUserForRole(userObj);
      setRoleActionType('revoke');
      setIsRoleModalOpen(true);
    }
  };

  const executeRoleToggle = () => {
    if (!selectedUserForRole || !roleActionType) return;

    const targetRole = roleActionType === 'grant' ? 'admin' : 'student';
    
    const updated = users.map(u => {
      if (u.id === selectedUserForRole.id) {
        return { ...u, role: targetRole };
      }
      // If we are granting admin, demote any other admin to student to enforce "only one admin"
      if (roleActionType === 'grant' && u.role === 'admin') {
        return { ...u, role: 'student' as const };
      }
      return u;
    });

    updateUsersState(updated);
    
    // Add real security logs and dynamic notifications
    if (roleActionType === 'grant') {
      triggerAddLog('Phân quyền Admin', `Cấp quyền Quản trị viên (Admin) duy nhất cho "${selectedUserForRole.name}"`);
      
      triggerAddNotification(
        `Bạn vừa được Chủ sở hữu hệ thống cấp quyền Quản trị viên (Admin).`,
        `You have been granted Administrator privileges by the System Owner.`,
        'admin',
        selectedUserForRole.id
      );
      triggerAddNotification(
        `🔑 Bạn vừa cấp quyền Admin cho ${selectedUserForRole.name}.`,
        `🔑 You have successfully granted Admin privileges to ${selectedUserForRole.name}.`,
        'owner'
      );
    } else {
      triggerAddLog('Thu hồi quyền Admin', `Thu hồi quyền Quản trị viên (Admin) của "${selectedUserForRole.name}"`);
      
      triggerAddNotification(
        `Quyền Quản trị viên của bạn đã bị thu hồi bởi Chủ sở hữu. Vai trò mới của bạn là Học viên.`,
        `Your Administrator privileges have been revoked. Your new role is Student.`,
        'student',
        selectedUserForRole.id
      );
      triggerAddNotification(
        `🔒 Quyền Admin của ${selectedUserForRole.name} đã bị thu hồi.`,
        `🔒 Admin privileges for ${selectedUserForRole.name} have been revoked.`,
        'owner'
      );
    }

    setIsRoleModalOpen(false);
    setSelectedUserForRole(null);
    setRoleActionType(null);
  };

  // Student lock toggling
  const handleToggleStudentLock = (userId: string) => {
    const userObj = users.find(u => u.id === userId);
    const updated = users.map(u => {
      if (u.id === userId) {
        const newStatus = u.status === 'active' ? 'locked' as const : 'active' as const;
        return { ...u, status: newStatus };
      }
      return u;
    });
    updateUsersState(updated);
    
    if (userObj) {
      const isLocking = userObj.status === 'active';
      triggerAddLog(
        isLocking ? 'Khóa tài khoản' : 'Mở khóa tài khoản', 
        `Đã ${isLocking ? 'khóa' : 'mở khóa'} thành công tài khoản "${userObj.name}"`
      );

      triggerAddNotification(
        `Tài khoản của bạn đã bị ${isLocking ? 'khóa tạm thời' : 'mở khóa'} bởi Ban quản trị.`,
        `Your account has been ${isLocking ? 'temporarily locked' : 'unlocked'} by the Admin.`,
        'student',
        userId
      );
      triggerAddNotification(
        `Đã ${isLocking ? 'khóa' : 'mở khóa'} thành công tài khoản học viên "${userObj.name}".`,
        `Successfully ${isLocking ? 'locked' : 'unlocked'} student account "${userObj.name}".`,
        'admin'
      );
      triggerAddNotification(
        `Đã ${isLocking ? 'khóa' : 'mở khóa'} thành công tài khoản học viên "${userObj.name}".`,
        `Successfully ${isLocking ? 'locked' : 'unlocked'} student account "${userObj.name}".`,
        'owner'
      );
    }
  };

  // Adding class
  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;

    const newClass: Class = {
      id: `class-${Date.now()}`,
      name: newClassName.trim(),
      status: newClassStatus,
      createdAt: new Date().toISOString().split('T')[0],
      studentIds: []
    };

    updateClassesState([...classes, newClass]);

    triggerAddNotification(
      `Lớp học mới "${newClass.name}" đã được tạo thành công trên hệ thống.`,
      `New class "${newClass.name}" has been successfully created.`,
      'admin'
    );
    triggerAddNotification(
      `Lớp học mới "${newClass.name}" đã được tạo thành công trên hệ thống.`,
      `New class "${newClass.name}" has been successfully created.`,
      'owner'
    );

    setNewClassName('');
    setShowAddClassModal(false);
  };

  // Adding exam
  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamTitle.trim()) return;

    const newExam: Exam = {
      id: `exam-${newExamType}-${Date.now()}`,
      title: newExamTitle.trim(),
      type: newExamType,
      duration: newExamDuration,
      questionsCount: newExamQuestions,
      status: newExamStatus,
      createdAt: new Date().toISOString().split('T')[0]
    };

    updateExamsState([...exams, newExam]);

    triggerAddNotification(
      `📝 Có đề thi mới được thêm.`,
      `📝 A new exam has been added.`,
      'admin'
    );
    triggerAddNotification(
      `📝 Có đề thi mới được thêm.`,
      `📝 A new exam has been added.`,
      'owner'
    );
    triggerAddNotification(
      `📢 Có đề luyện tập mới.`,
      `📢 A new practice exam has been added.`,
      'student'
    );

    setNewExamTitle('');
    setShowAddExamModal(false);
  };

  // Adding member to class
  const handleEnrollStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId || !enrollStudentSearch.trim()) return;

    // Search student by phone or email
    const student = users.find(u => 
      u.role === 'student' && 
      (u.phone === enrollStudentSearch.trim() || u.email.toLowerCase() === enrollStudentSearch.trim().toLowerCase())
    );

    if (!student) {
      alert('Không tìm thấy học sinh nào khớp với Số điện thoại hoặc Email này trên hệ thống. Hãy thử bằng sđt học viên "0987654321".');
      return;
    }

    // Check if already in class
    const cls = classes.find(c => c.id === activeClassId);
    if (cls?.studentIds.includes(student.id)) {
      alert('Học viên này đã ở trong lớp học này rồi.');
      return;
    }

    // Add to class student list
    const updatedClasses = classes.map(c => {
      if (c.id === activeClassId) {
        return { ...c, studentIds: [...c.studentIds, student.id] };
      }
      return c;
    });

    updateClassesState(updatedClasses);

    // Add real notifications
    const targetClass = classes.find(c => c.id === activeClassId);
    if (targetClass) {
      triggerAddNotification(
        `🏫 Bạn vừa được thêm vào lớp ${targetClass.name}.`,
        `🏫 You have been added to class ${targetClass.name}.`,
        'student',
        student.id
      );
      triggerAddNotification(
        `🏫 Học sinh ${student.name} vừa được thêm vào lớp ${targetClass.name}.`,
        `🏫 Student ${student.name} has been added to class ${targetClass.name}.`,
        'admin'
      );
      triggerAddNotification(
        `🏫 Học sinh ${student.name} vừa được thêm vào lớp ${targetClass.name}.`,
        `🏫 Student ${student.name} has been added to class ${targetClass.name}.`,
        'owner'
      );
    }

    setEnrollStudentSearch('');
    setShowAddStudentToClassModal(false);
  };

  // Assign Homework form submit
  const handleAssignHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId || !assignExamId) return;

    const exam = exams.find(ex => ex.id === assignExamId);
    if (!exam) return;

    const cls = classes.find(c => c.id === activeClassId);
    if (!cls) return;

    // Build default pending submission list for all students currently in class
    const submissions = cls.studentIds.map(studentId => ({
      studentId,
      status: 'pending' as const
    }));

    const newAssignment: Assignment = {
      id: `assign-${Date.now()}`,
      classId: activeClassId,
      examId: assignExamId,
      title: `Bài tập: ${exam.title}`,
      type: exam.type,
      createdAt: new Date().toISOString().split('T')[0],
      deadline: assignDeadline,
      status: 'active',
      submissions
    };

    updateAssignmentsState([...assignments, newAssignment]);

    // Send notification to all enrolled students
    cls.studentIds.forEach(studentId => {
      triggerAddNotification(
        `📚 Giáo viên vừa giao bài ${exam.title}.`,
        `📚 Teacher assigned ${exam.title}.`,
        'student',
        studentId
      );
    });

    triggerAddNotification(
      `📚 ${exam.title} đã được giao cho lớp ${cls.name}.`,
      `📚 ${exam.title} has been assigned to class ${cls.name}.`,
      'admin'
    );
    triggerAddNotification(
      `📚 ${exam.title} đã được giao cho lớp ${cls.name}.`,
      `📚 ${exam.title} has been assigned to class ${cls.name}.`,
      'owner'
    );

    setShowAssignModal(false);
    
    if (assignNotify) {
      alert(`Bài tập đã được giao thành công!\nHệ thống gửi thông báo đến ${cls.studentIds.length} học viên lớp "${cls.name}".`);
    }
  };

  const handleDeassignHomework = (id: string) => {
    if (confirm('Bạn có chắc chắn muốn hủy giao bài tập này? Mọi câu trả lời và điểm số liên quan sẽ bị xóa.')) {
      updateAssignmentsState(assignments.filter(a => a.id !== id));
    }
  };

  // Quick stats calculations
  const stats = getAdminStats();
  const t = translations[language];

  // If student role, delegate view entirely to StudentPortal
  if (currentUser && currentUser.role === 'student' && settings) {
    return (
      <StudentPortal 
        currentUser={currentUser}
        classes={classes}
        exams={exams}
        assignments={assignments}
        centerSettings={settings}
        onLogout={handleLogout}
        onUpdateAssignments={updateAssignmentsState}
        theme={theme}
        setTheme={setTheme}
        language={language}
        setLanguage={setLanguage}
        notifications={getActiveNotifications()}
        onMarkAllRead={handleMarkAllRead}
        onClearNotifications={handleClearNotifications}
        onMarkRead={handleMarkRead}
        onAddNotification={triggerAddNotification}
      />
    );
  }

  // Active Class details retrieval
  const activeClass = classes.find(c => c.id === activeClassId);
  const classStudents = activeClass 
    ? users.filter(u => u.role === 'student' && activeClass.studentIds.includes(u.id)) 
    : [];
  const classAssignments = activeClass
    ? assignments.filter(a => a.classId === activeClass.id)
    : [];

  // Active Assignment details retrieval
  const activeAssignment = assignments.find(a => a.id === activeAssignmentId);
  const activeAssignmentExam = activeAssignment 
    ? exams.find(e => e.id === activeAssignment.examId) 
    : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased">

      {currentUser && settings ? (
        <div className="flex flex-1 min-h-0">
          {/* SIDEBAR RENDER */}
          {currentUser.role === 'owner' ? (
            <OwnerSidebar 
              currentRoute={currentRoute}
              onNavigate={setCurrentRoute}
              currentUser={currentUser}
              centerSettings={settings}
              onLogout={handleLogout}
              language={language}
            />
          ) : (
            <AdminSidebar 
              currentRoute={currentRoute}
              onNavigate={setCurrentRoute}
              currentUser={currentUser}
              centerSettings={settings}
              onLogout={handleLogout}
              language={language}
            />
          )}

          {/* MAIN CONTAINER */}
          <div className="flex-1 flex flex-col md:pl-64 min-h-screen">
            <AdminHeader 
              currentRoute={currentRoute}
              currentUser={currentUser}
              centerSettings={settings}
              onLogout={handleLogout}
              theme={theme}
              setTheme={setTheme}
              language={language}
              setLanguage={setLanguage}
              notifications={getActiveNotifications()}
              onMarkAllRead={handleMarkAllRead}
              onClearNotifications={handleClearNotifications}
              onMarkRead={handleMarkRead}
            />

            {/* VIEWS DIRECTORY */}
            <main className="flex-1 p-8 overflow-y-auto max-w-7xl w-full mx-auto space-y-6">
              
              {/* ==================================================== */}
              {/* OWNER - DASHBOARD */}
              {/* ==================================================== */}
              {currentRoute === 'owner/dashboard' && (
                <div className="space-y-6 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{t.ownerDashboardTitle}</h2>
                      <p className="text-sm text-slate-500 mt-1">
                        {t.ownerDashboardSubtitle}
                      </p>
                    </div>
                  </div>

                  {/* System Overview Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                    <div className="glass-card p-6 flex items-center justify-between group">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">{t.sysUsers}</span>
                        <span className="text-2xl font-extrabold text-slate-800 mt-2 block">{users.length} {t.sysAccountsSuffix}</span>
                      </div>
                      <span className="p-3 rounded-lg bg-indigo-50 text-indigo-600 font-bold text-lg group-hover:scale-105 transition-transform">👥</span>
                    </div>

                    <div className="glass-card p-6 flex items-center justify-between group">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">{t.sysAdmins}</span>
                        <span className="text-2xl font-extrabold text-slate-800 mt-2 block">{users.filter(u => u.role === 'admin').length} {t.sysPeopleSuffix}</span>
                      </div>
                      <span className="p-3 rounded-lg bg-blue-50 text-blue-600 font-bold text-lg group-hover:scale-105 transition-transform">🔑</span>
                    </div>

                    <div className="glass-card p-6 flex items-center justify-between group">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">{t.sysEnrolled}</span>
                        <span className="text-2xl font-extrabold text-slate-800 mt-2 block">{stats.enrolledStudentsCount} {t.sysStudentSuffix}</span>
                      </div>
                      <span className="p-3 rounded-lg bg-emerald-50 text-emerald-600 font-bold text-lg group-hover:scale-105 transition-transform">👨‍🎓</span>
                    </div>

                    <div className="glass-card p-6 flex items-center justify-between group">
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">{t.sysClasses}</span>
                        <span className="text-2xl font-extrabold text-teal-600 mt-2 block">{classes.length} {t.sysClassSuffix}</span>
                      </div>
                      <span className="p-3 rounded-lg bg-teal-50 text-teal-600 font-bold text-lg group-hover:scale-105 transition-transform">🏫</span>
                    </div>
                  </div>

                  {/* Quick activities */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="glass-card p-6 space-y-4">
                      <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5 border-b border-slate-50 pb-3">
                        <ShieldAlert size={16} className="text-indigo-600" />
                        <span>{t.ownerSupremeTitle}</span>
                      </h3>
                      <div className="text-xs text-slate-600 leading-relaxed space-y-2.5">
                        <p>
                          1. <strong>{language === 'vi' ? 'Thu hồi và cấp quyền Admin:' : 'Revoke and promote Admin:'}</strong> {t.ownerSupremeRule1}
                        </p>
                        <p>
                          2. <strong>{language === 'vi' ? 'Bảo mật danh tính:' : 'Identity Isolation:'}</strong> {t.ownerSupremeRule2}
                        </p>
                        <p>
                          3. <strong>{language === 'vi' ? 'Toàn quyền truy cập:' : 'Universal Access:'}</strong> {t.ownerSupremeRule3}
                        </p>
                      </div>
                    </div>

                    <div className="glass-card p-6 space-y-4">
                      <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5 border-b border-slate-50 pb-3">
                        <span>{t.activityLogTitle}</span>
                      </h3>
                      <div className="space-y-3 max-h-48 overflow-y-auto">
                        {securityLogs.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-4">{t.activityLogEmpty}</p>
                        ) : (
                          securityLogs.map((log: any) => (
                            <div key={log.id} className="flex items-start justify-between text-xs border-b border-slate-50 pb-2">
                              <div>
                                <p className="font-bold text-slate-800">{log.action}</p>
                                <p className="text-[10px] text-slate-400">{log.detail}</p>
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold font-mono">{log.time}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* OWNER - USERS */}
              {currentRoute === 'owner/users' && (
                <div className="space-y-6 animate-fade-in">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      {language === 'vi' ? 'Danh Sách Người Dùng Hệ Thống' : 'System Accounts Registry'}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {language === 'vi' 
                        ? 'Giám sát trạng thái hoạt động của mọi thành viên đã đăng ký tài khoản trên website.' 
                        : 'Monitor authorization states and activity records of all registered accounts.'}
                    </p>
                  </div>
                  <OwnerUserTable 
                    users={users}
                    classes={classes}
                    onToggleStatus={handleToggleStudentLock}
                    onViewDetails={(id) => {
                      const user = users.find(u => u.id === id);
                      if (language === 'vi') {
                        alert(`Chi tiết tài khoản:\nHọ tên: ${user?.name}\nEmail: ${user?.email}\nSố điện thoại: ${user?.phone}\nVai trò: ${user?.role.toUpperCase() === 'OWNER' ? 'CHỦ HỆ THỐNG' : user?.role.toUpperCase() === 'ADMIN' ? 'QUẢN TRỊ VIÊN' : 'HỌC VIÊN'}\nTrạng thái: ${user?.status === 'active' ? 'ĐANG HOẠT ĐỘNG' : 'ĐÃ BỊ KHÓA'}`);
                      } else {
                        alert(`Account Details:\nFull name: ${user?.name}\nEmail: ${user?.email}\nPhone: ${user?.phone}\nRole: ${user?.role.toUpperCase() === 'OWNER' ? 'SYSTEM OWNER' : user?.role.toUpperCase() === 'ADMIN' ? 'ADMINISTRATOR' : 'STUDENT'}\nStatus: ${user?.status === 'active' ? 'ACTIVE' : 'LOCKED'}`);
                      }
                    }}
                    language={language}
                  />
                </div>
              )}

              {/* OWNER - PERMISSIONS (Cấp quyền Admin) */}
              {currentRoute === 'owner/permissions' && (
                <div className="space-y-6 animate-fade-in">
                  <PermissionTable 
                    users={users}
                    currentUserId={currentUser.id}
                    onGrantAdmin={initiateGrantAdmin}
                    onRevokeAdmin={initiateRevokeAdmin}
                    language={language}
                  />
                </div>
              )}

              {/* OWNER - SETTINGS */}
              {currentRoute === 'owner/settings' && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      {language === 'vi' ? 'Cấu Hình Bảo Mật Hệ Thống' : 'System Security Settings'}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {language === 'vi' 
                        ? 'Giám sát hạ tầng lõi bảo mật và cập nhật thông tin mật mã định danh tối mật.' 
                        : 'Oversee core safety parameters and personalize top-secret authentication credentials.'}
                    </p>
                  </div>
                  <OwnerSettings 
                    currentUser={currentUser}
                    onUpdateProfile={(updatedUser) => {
                      setCurrentUser(updatedUser);
                      const updatedUsers = users.map(u => u.id === updatedUser.id ? updatedUser : u);
                      updateUsersState(updatedUsers);
                    }}
                    language={language}
                  />
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - DASHBOARD */}
              {/* ==================================================== */}
              {currentRoute === 'admin/dashboard' && (
                <div className="space-y-6 animate-fade-in">
                  {/* Greeting */}
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      {language === 'vi' ? 'Xin chào' : 'Welcome'}, {currentUser.name}!
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {language === 'vi' 
                        ? 'Dưới đây là các thông số vận hành tổng quan và hoạt động học viên gần đây.' 
                        : 'Here is the overview of system operations and recent student activities.'}
                    </p>
                  </div>

                  {/* 4 Stat Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    <StatCard 
                      title={language === 'vi' ? 'Tổng học sinh đã xếp lớp' : 'Total enrolled students'}
                      value={`${stats.enrolledStudentsCount} ${language === 'vi' ? 'học sinh' : 'students'}`}
                      icon={Users}
                      description={language === 'vi' ? 'Chỉ tính những học sinh đã vào lớp' : 'Enrolled students in batches'}
                      colorTheme="indigo"
                    />
                    <StatCard 
                      title={language === 'vi' ? 'Tổng số lớp học' : 'Total batches'}
                      value={`${stats.classesCount} ${language === 'vi' ? 'Lớp' : 'Batches'}`}
                      icon={School}
                      description={language === 'vi' ? 'Đang hoạt động trong kỳ học' : 'Currently active in semester'}
                      colorTheme="purple"
                    />
                    <StatCard 
                      title={language === 'vi' ? 'Tổng số đề thi' : 'Total exams'}
                      value={`${stats.examsCount} ${language === 'vi' ? 'Đề' : 'Exams'}`}
                      icon={BookOpen}
                      description={language === 'vi' ? 'Kho đề nghe, đọc, viết, nói' : 'Repository of IELTS tests'}
                      colorTheme="amber"
                    />
                    <StatCard 
                      title={language === 'vi' ? 'Bài tập đang giao' : 'Active assignments'}
                      value={`${stats.activeAssignmentsCount} ${language === 'vi' ? 'Bài' : 'Assignments'}`}
                      icon={Clock}
                      description={language === 'vi' ? 'Bài nộp đang chờ đánh giá' : 'Submissions awaiting review'}
                      colorTheme="emerald"
                    />
                  </div>

                  {/* Charts section & Recent classes */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2">
                      <ChartCard 
                        type="line"
                        title={language === 'vi' ? 'Tần suất làm bài của học sinh (6 tháng gần nhất)' : 'Student homework frequency (last 6 months)'}
                        subtitle={language === 'vi' ? 'Mô phỏng tổng số lượt nộp bài thi thử trực tuyến' : 'Simulated mock exam submissions overview'}
                      />
                    </div>
                    
                    <div className="glass-card p-6 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-50 pb-2.5">
                        <h4 className="font-extrabold text-sm text-slate-800">
                          {language === 'vi' ? 'Lớp học IELTS mới tạo' : 'Recently created IELTS batches'}
                        </h4>
                        <button onClick={() => setCurrentRoute('admin/classes')} className="text-xs font-bold text-blue-600 hover:underline">
                          {language === 'vi' ? 'Tất cả' : 'All'}
                        </button>
                      </div>
                      <div className="space-y-3">
                        {classes.slice(0, 3).map(cls => (
                          <div key={cls.id} className="flex items-center justify-between text-xs p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <div>
                              <p className="font-bold text-slate-800">{cls.name}</p>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {language === 'vi' ? 'Sĩ số:' : 'Size:'} {cls.studentIds.length} {language === 'vi' ? 'học viên' : 'students'}
                              </p>
                            </div>
                            <span className="font-semibold text-blue-600">{cls.createdAt}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - EXAMS (Quản lý đề) */}
              {/* ==================================================== */}
              {currentRoute === 'admin/exams' && (
                <div className="space-y-6 animate-fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                        {language === 'vi' ? 'Kho Đề Thi IELTS' : 'IELTS Exam Repository'}
                      </h2>
                      <p className="text-sm text-slate-500 mt-1">
                        {language === 'vi' 
                          ? 'Quản lý các đề thi Listening, Reading, Writing, Speaking và Đề thi thử (Full Test).' 
                          : 'Manage IELTS Listening, Reading, Writing, Speaking, and Full Mock Exams.'}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAddExamModal(true)}
                      className="inline-flex items-center gap-1.5 px-4.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md shadow-blue-500/10 transition-all self-start sm:self-center cursor-pointer"
                    >
                      <Plus size={15} />
                      {language === 'vi' ? 'Thêm đề thi mới' : 'Create new exam'}
                    </button>
                  </div>

                  {/* Simple skills tabs */}
                  <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {exams.map(exam => (
                      <ExamCard 
                        key={exam.id}
                        exam={exam}
                        language={language}
                        onPreview={(ex) => alert(
                          language === 'vi'
                            ? `[Xem trước] Đề thi: ${ex.title}\nCấu trúc: ${ex.questionsCount} câu | Thời gian: ${ex.duration} phút.`
                            : `[Preview] Exam: ${ex.title}\nStructure: ${ex.questionsCount} questions | Duration: ${ex.duration} mins.`
                        )}
                        onEdit={(ex) => alert(
                          language === 'vi'
                            ? `Sửa đề: Tính năng sửa tiêu đề và thời gian làm bài của "${ex.title}".`
                            : `Edit exam: Feature to edit title and duration of "${ex.title}".`
                        )}
                        onDelete={(id) => {
                          if (confirm(
                            language === 'vi'
                              ? 'Bạn có chắc muốn xóa đề thi này khỏi hệ thống?'
                              : 'Are you sure you want to delete this exam from the system?'
                          )) {
                            updateExamsState(exams.filter(e => e.id !== id));
                          }
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - CLASSES (Quản lý lớp học) */}
              {/* ==================================================== */}
              {currentRoute === 'admin/classes' && (
                <div className="space-y-6 animate-fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                        {language === 'vi' ? 'Quản Lý Lớp Học IELTS' : 'IELTS Class Management'}
                      </h2>
                      <p className="text-sm text-slate-500 mt-1">
                        {language === 'vi' 
                          ? 'Khởi tạo các lớp, theo dõi sĩ số, thêm học viên mới và trực tiếp giao bài tập.' 
                          : 'Initialize classes, monitor size, add new students, and assign homework directly.'}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAddClassModal(true)}
                      className="inline-flex items-center gap-1.5 px-4.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md shadow-blue-500/10 transition-all self-start sm:self-center cursor-pointer"
                    >
                      <Plus size={15} />
                      {language === 'vi' ? 'Tạo lớp học mới' : 'Create new batch'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {classes.map(cls => (
                      <ClassCard 
                        key={cls.id}
                        cls={cls}
                        language={language}
                        onViewDetails={(id) => {
                          setActiveClassId(id);
                          setClassDetailTab('members');
                          setCurrentRoute('admin/classes/detail');
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - CLASS DETAIL */}
              {/* ==================================================== */}
              {currentRoute === 'admin/classes/detail' && activeClass && (
                <div className="space-y-6 animate-fade-in">
                  {/* Back button and Class Header */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setActiveClassId(null);
                        setCurrentRoute('admin/classes');
                      }}
                      className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors cursor-pointer"
                    >
                      <ChevronRight size={18} className="rotate-180" />
                    </button>
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
                        {language === 'vi' ? 'Chi tiết lớp học' : 'Class Details'}
                      </span>
                      <h2 className="text-xl font-extrabold text-slate-900">{activeClass.name}</h2>
                    </div>
                  </div>

                  {/* Tabs switch */}
                  <div className="flex border-b border-slate-200">
                    <button
                      onClick={() => setClassDetailTab('members')}
                      className={`px-5 py-3 text-xs font-bold transition-all border-b-2 uppercase tracking-wider cursor-pointer ${
                        classDetailTab === 'members'
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {language === 'vi' ? 'Thành Viên' : 'Members'} ({classStudents.length})
                    </button>
                    <button
                      onClick={() => setClassDetailTab('assignments')}
                      className={`px-5 py-3 text-xs font-bold transition-all border-b-2 uppercase tracking-wider cursor-pointer ${
                        classDetailTab === 'assignments'
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {language === 'vi' ? 'Bài Tập Đã Giao' : 'Assigned Homework'} ({classAssignments.length})
                    </button>
                  </div>

                  {/* TAB 1: MEMBERS */}
                  {classDetailTab === 'members' && (
                    <div className="space-y-5">
                      <div className="flex justify-between items-center glass-card p-4 rounded-xl">
                        <span className="text-xs text-slate-500 font-semibold">
                          {language === 'vi' 
                            ? 'Thêm học sinh có tài khoản sẵn vào lớp bằng số điện thoại.' 
                            : 'Add registered students to this batch using their phone number.'}
                        </span>
                        <button
                          onClick={() => setShowAddStudentToClassModal(true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-100 transition-all cursor-pointer"
                        >
                          <Plus size={14} />
                          {language === 'vi' ? 'Thêm học sinh' : 'Add student'}
                        </button>
                      </div>

                      {/* Members list table */}
                      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                              <th className="px-6 py-4">{language === 'vi' ? 'Họ và tên' : 'Full name'}</th>
                              <th className="px-6 py-4">{language === 'vi' ? 'Số điện thoại' : 'Phone number'}</th>
                              <th className="px-6 py-4">Listening</th>
                              <th className="px-6 py-4">Reading</th>
                              <th className="px-6 py-4">Writing</th>
                              <th className="px-6 py-4">Speaking</th>
                              <th className="px-6 py-4">{language === 'vi' ? 'Thời gian học' : 'Study duration'}</th>
                              <th className="px-6 py-4 text-right">{language === 'vi' ? 'Hành động' : 'Action'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm text-slate-700 font-medium">
                            {classStudents.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="text-center py-12 text-slate-400 text-xs">
                                  {language === 'vi' 
                                    ? 'Lớp học này chưa có học viên nào. Hãy thêm học sinh vào lớp bằng cách nhập sđt "0987654321".'
                                    : 'This class has no students yet. Add students to class by entering phone number "0987654321".'}
                                </td>
                              </tr>
                            ) : (
                              classStudents.map(student => {
                                // Retrieve student stats from completions
                                return (
                                  <tr key={student.id} className="hover:bg-slate-50/30 transition-colors">
                                    <td className="px-6 py-4">
                                      <div className="font-bold text-slate-900">{student.name}</div>
                                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">{student.email}</div>
                                    </td>
                                    <td className="px-6 py-4 font-semibold font-mono text-xs">{student.phone}</td>
                                    <td className="px-6 py-4 text-teal-600 font-extrabold">Band 7.5</td>
                                    <td className="px-6 py-4 text-indigo-600 font-extrabold">Band 8.0</td>
                                    <td className="px-6 py-4 text-amber-600 font-extrabold">Band 6.0</td>
                                    <td className="px-6 py-4 text-purple-600 font-extrabold">Band 6.5</td>
                                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                                      {language === 'vi' ? '120 giờ' : '120 hrs'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                      <button
                                        onClick={() => {
                                          if (confirm(
                                            language === 'vi'
                                              ? 'Xóa học sinh này khỏi lớp học?'
                                              : 'Remove this student from the class?'
                                          )) {
                                            const updatedClasses = classes.map(c => {
                                              if (c.id === activeClass.id) {
                                                return { ...c, studentIds: c.studentIds.filter(id => id !== student.id) };
                                              }
                                              return c;
                                            });
                                            updateClassesState(updatedClasses);
                                          }
                                        }}
                                        className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                                      >
                                        {language === 'vi' ? 'Xóa khỏi lớp' : 'Remove from class'}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: ASSIGNMENTS */}
                  {classDetailTab === 'assignments' && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-center glass-card p-4 rounded-xl">
                        <span className="text-xs text-slate-500 font-semibold">
                          {language === 'vi' 
                            ? 'Tự động hóa dải bài thi thử giao cho học viên, theo dõi dải điểm trung bình nộp bài.' 
                            : 'Automate simulated exams assigned to students, track average submission bands.'}
                        </span>
                        <button
                          onClick={() => {
                            if (exams.length === 0) {
                              alert(
                                language === 'vi'
                                  ? 'Vui lòng tạo ít nhất một đề thi trước khi giao bài.'
                                  : 'Please create at least one exam before assigning.'
                              );
                              return;
                            }
                            setAssignExamId(exams[0].id);
                            setShowAssignModal(true);
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-md shadow-blue-500/10 transition-all cursor-pointer"
                        >
                          <Plus size={14} />
                          {language === 'vi' ? 'Giao bài tập mới' : 'Assign new homework'}
                        </button>
                      </div>

                      {/* Assignments cards container */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {classAssignments.map(assign => (
                          <AssignmentCard 
                            key={assign.id}
                            assignment={assign}
                            exams={exams}
                            language={language}
                            onViewDetails={(id) => {
                              setActiveAssignmentId(id);
                            }}
                            onEdit={(assignObj) => {
                              const newDeadline = prompt(
                                language === 'vi'
                                  ? 'Nhập hạn nộp mới (YYYY-MM-DD):'
                                  : 'Enter new deadline (YYYY-MM-DD):', 
                                assignObj.deadline
                              );
                              if (newDeadline) {
                                const updated = assignments.map(a => {
                                  if (a.id === assignObj.id) {
                                    return { ...a, deadline: newDeadline };
                                  }
                                  return a;
                                });
                                updateAssignmentsState(updated);
                              }
                            }}
                            onDelete={handleDeassignHomework}
                          />
                        ))}
                      </div>

                      {/* CHI TIẾT BÀI TẬP OVERLAY PANEL */}
                      {activeAssignment && (
                        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-md space-y-4 animate-fade-in">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                              <span className="text-[10px] text-blue-600 font-bold uppercase tracking-wider">Danh sách bài nộp chi tiết</span>
                              <h4 className="font-extrabold text-slate-900 text-sm mt-0.5">{activeAssignment.title}</h4>
                            </div>
                            <button
                              onClick={() => setActiveAssignmentId(null)}
                              className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition-colors"
                            >
                              <X size={18} />
                            </button>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                                  <th className="px-6 py-3">Học sinh</th>
                                  <th className="px-6 py-3">Số điện thoại</th>
                                  <th className="px-6 py-3">Trạng thái nộp</th>
                                  <th className="px-6 py-3">Thời gian làm bài</th>
                                  <th className="px-6 py-3">Điểm số</th>
                                  <th className="px-6 py-3 text-right">Ngày nộp</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs text-slate-700 font-semibold">
                                {activeAssignment.submissions?.map((sub, idx) => {
                                  const student = users.find(u => u.id === sub.studentId);
                                  if (!student) return null;

                                  return (
                                    <tr key={idx} className="hover:bg-slate-50/30">
                                      <td className="px-6 py-3 font-bold text-slate-900">{student.name}</td>
                                      <td className="px-6 py-3 font-mono">{student.phone}</td>
                                      <td className="px-6 py-3">
                                        {sub.status === 'done' ? (
                                          <span className="text-emerald-600 font-bold flex items-center gap-1">
                                            ✅ Đã làm
                                          </span>
                                        ) : (
                                          <span className="text-slate-400 font-semibold flex items-center gap-1">
                                            ❌ Chưa làm
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-6 py-3 font-mono">{sub.duration ? `${sub.duration} phút` : '—'}</td>
                                      <td className="px-6 py-3 font-extrabold text-blue-600">{sub.score ? `Band ${sub.score}` : '—'}</td>
                                      <td className="px-6 py-3 text-right text-slate-500">
                                        {sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString('vi-VN') : '—'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - STUDENTS (Quản lý học sinh) */}
              {/* ==================================================== */}
              {currentRoute === 'admin/students' && (
                <div className="space-y-6 animate-fade-in">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      {language === 'vi' ? 'Học Viên Hệ Thống' : 'Registered Students'}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">
                      {language === 'vi' 
                        ? 'Danh sách tất cả các học viên đăng ký từ website của trung tâm.' 
                        : 'List of all students registered from the center website.'}
                    </p>
                  </div>

                  <DataTable 
                    students={users.filter(u => u.role === 'student')}
                    classes={classes}
                    language={language}
                    onToggleStatus={handleToggleStudentLock}
                    onViewDetails={(id) => {
                      const studentObj = users.find(u => u.id === id);
                      if (studentObj) {
                        alert(
                          language === 'vi'
                            ? `Xem thông tin chi tiết:\nTên: ${studentObj.name}\nEmail: ${studentObj.email}\nPhone: ${studentObj.phone}\nTrạng thái: ${studentObj.status.toUpperCase()}`
                            : `View Details:\nName: ${studentObj.name}\nEmail: ${studentObj.email}\nPhone: ${studentObj.phone}\nStatus: ${studentObj.status.toUpperCase()}`
                        );
                      }
                    }}
                  />
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - STATISTICS (Báo cáo thống kê) */}
              {/* ==================================================== */}
              {currentRoute === 'admin/statistics' && (
                <div className="space-y-6 animate-fade-in">
                  <div>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Báo Cáo & Thống Kê Học Tập</h2>
                    <p className="text-sm text-slate-500 mt-1">Các chỉ số đo lường hiệu suất tiếp thu kiến thức và sự cải thiện kỹ năng của học sinh.</p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <ChartCard 
                      type="skills"
                      title="Điểm trung bình theo từng kỹ năng IELTS"
                      subtitle="Báo cáo dải điểm thực tế của toàn bộ học viên trung tâm"
                    />
                    <ChartCard 
                      type="bar"
                      title="Số lượng bài tập hoàn thành hàng tuần"
                      subtitle="Giám sát thái độ học tập và mức độ chăm chỉ của học sinh"
                    />
                  </div>
                </div>
              )}

              {/* ==================================================== */}
              {/* ADMIN - SETTINGS (Cài đặt trung tâm) */}
              {/* ==================================================== */}
              {currentRoute === 'admin/settings' && settings && (
                <div className="bg-white border border-slate-100 rounded-2xl p-8 shadow-sm max-w-4xl animate-fade-in space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-lg">Thiết Lập Thông Tin Hiển Thị Trung Tâm</h3>
                      <p className="text-xs text-slate-500 mt-1 leading-normal">
                        Chỉnh sửa thông tin liên hệ và hình ảnh của trung tâm luyện thi. Những thông số này ảnh hưởng trực tiếp đến logo, slogan, và giao diện đăng nhập của học sinh.
                      </p>
                    </div>
                    <div>
                      {!isEditingSettings ? (
                        <button
                          type="button"
                          onClick={() => setIsEditingSettings(true)}
                          className="px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-extrabold rounded-xl text-xs transition-colors border border-indigo-200/50 flex items-center gap-1.5 shadow-sm"
                        >
                          ✏️ Nhấn để sửa thông tin
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingSettings(false);
                            setSettings(getStoredSettings());
                          }}
                          className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-xl text-xs transition-colors border border-slate-200 flex items-center gap-1.5 shadow-sm"
                        >
                          ❌ Hủy bỏ chỉnh sửa
                        </button>
                      )}
                    </div>
                  </div>

                  {showSettingsSuccess && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 animate-fade-in">
                      <span className="text-emerald-500 text-lg">✅</span>
                      <div className="flex-1">
                        <p className="text-xs font-bold text-emerald-800">Cập nhật thành công!</p>
                        <p className="text-[11px] text-emerald-600 mt-0.5">Thông tin cấu hình trung tâm đã được lưu trữ và cập nhật trên toàn hệ thống.</p>
                      </div>
                      <button 
                        onClick={() => setShowSettingsSuccess(false)} 
                        className="text-emerald-500 hover:text-emerald-700 font-bold text-xs"
                      >
                        Đóng
                      </button>
                    </div>
                  )}

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!isEditingSettings) return;
                    updateSettingsState(settings);
                    setIsEditingSettings(false);
                    setShowSettingsSuccess(true);

                    // Trigger dynamic notifications matching user request!
                    triggerAddNotification(
                      `🖼 Logo trung tâm vừa được cập nhật.`,
                      `🖼 Center logo has been successfully updated.`,
                      'admin'
                    );
                    triggerAddNotification(
                      `🖼 Logo trung tâm vừa được cập nhật.`,
                      `🖼 Center logo has been successfully updated.`,
                      'owner'
                    );
                    triggerAddNotification(
                      `📢 Trung tâm vừa cập nhật lịch học.`,
                      `📢 The center has updated the class schedule.`,
                      'student'
                    );

                    setTimeout(() => {
                      setShowSettingsSuccess(false);
                    }, 5000);
                  }} className="space-y-4 pt-2 text-sm">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Tên trung tâm IELTS</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.name} 
                          onChange={(e) => updateSettingsState({ ...settings, name: e.target.value })}
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Slogan hiển thị</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.slogan} 
                          onChange={(e) => updateSettingsState({ ...settings, slogan: e.target.value })}
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Số điện thoại liên hệ</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.phone} 
                          onChange={(e) => updateSettingsState({ ...settings, phone: e.target.value })}
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Địa chỉ Email</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.email} 
                          onChange={(e) => updateSettingsState({ ...settings, email: e.target.value })}
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Logo ký hiệu</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.logo} 
                          onChange={(e) => updateSettingsState({ ...settings, logo: e.target.value })}
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Địa chỉ Facebook</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.facebook} 
                          onChange={(e) => updateSettingsState({ ...settings, facebook: e.target.value })}
                          placeholder="Ví dụ: facebook.com/trungtamielts"
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Số điện thoại Zalo / Link Zalo</label>
                        <input 
                          type="text" 
                          readOnly={!isEditingSettings}
                          value={settings.zalo} 
                          onChange={(e) => updateSettingsState({ ...settings, zalo: e.target.value })}
                          placeholder="Ví dụ: zalo.me/0901234567"
                          className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                            isEditingSettings 
                              ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Địa chỉ trụ sở chính</label>
                      <input 
                        type="text" 
                        readOnly={!isEditingSettings}
                        value={settings.address} 
                        onChange={(e) => updateSettingsState({ ...settings, address: e.target.value })}
                        className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                          isEditingSettings 
                            ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                            : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Mô tả giới thiệu chi tiết</label>
                      <textarea 
                        rows={4}
                        readOnly={!isEditingSettings}
                        value={settings.description} 
                        onChange={(e) => updateSettingsState({ ...settings, description: e.target.value })}
                        className={`block w-full border rounded-lg p-2.5 text-xs font-medium transition-all ${
                          isEditingSettings 
                            ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                            : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      />
                    </div>

                    {/* Banner Image config */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Banner URL</label>
                      <input 
                        type="text" 
                        readOnly={!isEditingSettings}
                        value={settings.bannerUrl} 
                        onChange={(e) => updateSettingsState({ ...settings, bannerUrl: e.target.value })}
                        className={`block w-full border rounded-lg p-2.5 text-xs font-semibold transition-all ${
                          isEditingSettings 
                            ? 'bg-white border-slate-200 text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500' 
                            : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      />
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-4">
                      <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-[10px] text-red-700 max-w-md">
                        <strong>GIỚI HẠN QUYỀN HẠN:</strong> Admin không được phép thay đổi Owner của website, không thể phân phối lại các dải quyền quản trị viên cao cấp của hệ thống.
                      </div>
                      <button 
                        type="submit" 
                        disabled={!isEditingSettings}
                        className={`px-5 py-3 font-bold rounded-xl text-xs shadow-md transition-all duration-200 ${
                          isEditingSettings 
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-indigo-500/10' 
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                        }`}
                      >
                        {isEditingSettings ? '💾 Cập nhật thông tin hiển thị' : '🔒 Bấm nút Sửa ở trên đầu để chỉnh sửa'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </main>
          </div>
        </div>
      ) : (
        /* AUTHENTICATION ROUTING WALL */
        <div className="flex-1 flex items-center justify-center p-6 md:p-12 min-h-screen relative overflow-hidden bg-slate-50 dark:bg-slate-950 duration-200 transition-colors">
          <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] opacity-70 pointer-events-none z-0"></div>
          {currentRoute === 'register' ? (
            <RegisterForm 
              onRegisterSuccess={handleRegisterSuccess}
              onNavigateToLogin={() => setCurrentRoute('login')}
              users={users}
              theme={theme}
              setTheme={setTheme}
              language={language}
              setLanguage={setLanguage}
            />
          ) : (
            <LoginForm 
              onLoginSuccess={handleLoginSuccess}
              onNavigateToRegister={() => setCurrentRoute('register')}
              users={users}
              theme={theme}
              setTheme={setTheme}
              language={language}
              setLanguage={setLanguage}
            />
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* SYSTEM CONFIRMATION MODALS & OVERLAYS */}
      {/* ==================================================== */}
      
      {/* Permission Change Warning Modal for Owners */}
      <RoleModal 
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false);
          setSelectedUserForRole(null);
          setRoleActionType(null);
        }}
        onConfirm={executeRoleToggle}
        user={selectedUserForRole}
        actionType={roleActionType}
      />

      {/* Add Class Form Modal */}
      {showAddClassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md overflow-hidden animate-slide-up">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <span className="font-bold text-sm">Tạo Lớp Học IELTS Mới</span>
              <button onClick={() => setShowAddClassModal(false)} className="hover:text-slate-300 transition-colors">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddClass} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Tên lớp học</label>
                <input 
                  type="text" 
                  required
                  placeholder="Ví dụ: IELTS Intensive 6.5+ K20"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Trạng thái ban đầu</label>
                <select
                  value={newClassStatus}
                  onChange={(e) => setNewClassStatus(e.target.value as 'active' | 'inactive')}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="active">Khai giảng ngay (Active)</option>
                  <option value="inactive">Tạm ẩn lớp học (Inactive)</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                <button type="button" onClick={() => setShowAddClassModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-md shadow-indigo-500/10">Khởi tạo lớp</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Exam Form Modal */}
      {showAddExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md overflow-hidden animate-slide-up">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <span className="font-bold text-sm">Thêm Đề Thi Vào Kho</span>
              <button onClick={() => setShowAddExamModal(false)} className="hover:text-slate-300 transition-colors">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddExam} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Tiêu đề đề thi</label>
                <input 
                  type="text" 
                  required
                  placeholder="Ví dụ: Cambridge IELTS 19 Test 4 Listening"
                  value={newExamTitle}
                  onChange={(e) => setNewExamTitle(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Kỹ năng</label>
                  <select
                    value={newExamType}
                    onChange={(e) => setNewExamType(e.target.value as ExamType)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-600"
                  >
                    <option value="listening">Listening 🎧</option>
                    <option value="reading">Reading 📖</option>
                    <option value="writing">Writing ✍️</option>
                    <option value="speaking">Speaking 🗣️</option>
                    <option value="full">Full Test 📝</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Trạng thái</label>
                  <select
                    value={newExamStatus}
                    onChange={(e) => setNewExamStatus(e.target.value as 'published' | 'draft')}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-600"
                  >
                    <option value="published">Công khai (Hiện)</option>
                    <option value="draft">Bản nháp (Ẩn)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Thời gian làm (phút)</label>
                  <input 
                    type="number" 
                    required
                    min={1}
                    value={newExamDuration}
                    onChange={(e) => setNewExamDuration(parseInt(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Số lượng câu hỏi</label>
                  <input 
                    type="number" 
                    required
                    min={1}
                    value={newExamQuestions}
                    onChange={(e) => setNewExamQuestions(parseInt(e.target.value))}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold" 
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                <button type="button" onClick={() => setShowAddExamModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-md shadow-blue-500/10">Lưu đề thi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enroll Student to Class Form Modal */}
      {showAddStudentToClassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md overflow-hidden animate-slide-up">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <span className="font-bold text-sm">Thêm Học Sinh Vào Lớp</span>
              <button onClick={() => setShowAddStudentToClassModal(false)} className="hover:text-slate-300 transition-colors">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleEnrollStudent} className="p-6 space-y-4">
              <p className="text-xs text-slate-500 leading-normal">
                Nhập chính xác số điện thoại hoặc email của học sinh đã đăng ký tài khoản trên hệ thống để thêm vào danh sách lớp.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Số ĐT hoặc Email học viên</label>
                <input 
                  type="text" 
                  required
                  placeholder="Gợi ý: 0987654321 hoặc student@ielts.com"
                  value={enrollStudentSearch}
                  onChange={(e) => setEnrollStudentSearch(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                <button type="button" onClick={() => setShowAddStudentToClassModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold">Thêm vào lớp</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Homework / Test Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 w-full max-w-md overflow-hidden animate-slide-up">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <span className="font-bold text-sm">Giao Bài Tập Cho Lớp Học</span>
              <button onClick={() => setShowAssignModal(false)} className="hover:text-slate-300 transition-colors">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAssignHomework} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Lớp học tiếp nhận</label>
                <input 
                  type="text" 
                  disabled
                  value={activeClass?.name || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-500 font-semibold cursor-not-allowed" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Chọn đề thi tương ứng</label>
                <select
                  value={assignExamId}
                  onChange={(e) => setAssignExamId(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {exams.filter(ex => ex.status === 'published').map(ex => (
                    <option key={ex.id} value={ex.id}>[{ex.type.toUpperCase()}] — {ex.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Hạn nộp bài</label>
                <input 
                  type="date" 
                  required
                  value={assignDeadline}
                  onChange={(e) => setAssignDeadline(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input 
                  type="checkbox" 
                  id="assign_notify"
                  checked={assignNotify}
                  onChange={(e) => setAssignNotify(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="assign_notify" className="text-xs font-semibold text-slate-600 cursor-pointer">Gửi thông báo nộp bài đến học viên</label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">Hủy</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold">Giao bài ngay</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
