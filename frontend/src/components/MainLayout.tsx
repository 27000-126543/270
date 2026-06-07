import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  FolderKanban,
  Heart,
  Users,
  Wallet,
  FileCheck,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  User,
  Search
} from 'lucide-react';
import api from '../api';

const roleMenus: Record<string, Array<{ key: string; label: string; icon: React.ReactNode; path: string }>> = {
  admin: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '项目管理', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'donations', label: '捐赠管理', icon: <Heart className="w-5 h-5" />, path: '/donations' },
    { key: 'beneficiaries', label: '受益人管理', icon: <Users className="w-5 h-5" />, path: '/beneficiaries' },
    { key: 'disbursements', label: '拨款管理', icon: <Wallet className="w-5 h-5" />, path: '/disbursements' },
    { key: 'audits', label: '审计管理', icon: <FileCheck className="w-5 h-5" />, path: '/audits' },
    { key: 'reports', label: '统计报表', icon: <BarChart3 className="w-5 h-5" />, path: '/reports' },
  ],
  project_manager: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '我的项目', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'beneficiaries', label: '受益人', icon: <Users className="w-5 h-5" />, path: '/beneficiaries' },
    { key: 'disbursements', label: '拨款申请', icon: <Wallet className="w-5 h-5" />, path: '/disbursements' },
  ],
  donor: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '项目列表', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'donations', label: '我的捐赠', icon: <Heart className="w-5 h-5" />, path: '/donations' },
  ],
  beneficiary: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '可申请项目', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'beneficiaries', label: '我的申请', icon: <Users className="w-5 h-5" />, path: '/beneficiaries' },
    { key: 'disbursements', label: '拨款确认', icon: <Wallet className="w-5 h-5" />, path: '/disbursements' },
  ],
  finance: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '项目审批', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'donations', label: '捐赠记录', icon: <Heart className="w-5 h-5" />, path: '/donations' },
    { key: 'disbursements', label: '拨款管理', icon: <Wallet className="w-5 h-5" />, path: '/disbursements' },
    { key: 'reports', label: '统计报表', icon: <BarChart3 className="w-5 h-5" />, path: '/reports' },
  ],
  auditor: [
    { key: 'dashboard', label: '仪表盘', icon: <LayoutDashboard className="w-5 h-5" />, path: '/dashboard' },
    { key: 'projects', label: '项目列表', icon: <FolderKanban className="w-5 h-5" />, path: '/projects' },
    { key: 'audits', label: '审计任务', icon: <FileCheck className="w-5 h-5" />, path: '/audits' },
    { key: 'reports', label: '统计报表', icon: <BarChart3 className="w-5 h-5" />, path: '/reports' },
  ],
};

const roleNames: Record<string, string> = {
  admin: '系统管理员',
  project_manager: '项目负责人',
  donor: '捐赠人',
  beneficiary: '受益人',
  finance: '财务主管',
  auditor: '审计员',
};

const MainLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const menus = user ? roleMenus[user.role] || [] : [];

  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const response = await api.get('/notifications/unread-count');
        setUnreadCount(response.data.unread_count);
      } catch (err) {
        console.error('获取未读消息数量失败');
      }
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white border-r border-gray-200 flex flex-col transition-all duration-300 fixed h-full z-30`}>
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div className={`flex items-center gap-3 ${!sidebarOpen && 'justify-center'}`}>
            <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Heart className="w-6 h-6 text-primary-600" fill="currentColor" />
            </div>
            {sidebarOpen && (
              <div>
                <h1 className="font-bold text-gray-800">慈善基金会</h1>
                <p className="text-xs text-gray-500">管理系统</p>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors hidden md:block"
          >
            {sidebarOpen ? <X className="w-5 h-5 text-gray-500" /> : <Menu className="w-5 h-5 text-gray-500" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {menus.map((menu) => {
            const isActive = location.pathname === menu.path || location.pathname.startsWith(menu.path + '/');
            return (
              <button
                key={menu.key}
                onClick={() => navigate(menu.path)}
                className={`sidebar-item w-full ${isActive ? 'active' : ''} ${!sidebarOpen && 'justify-center px-2'}`}
                title={sidebarOpen ? undefined : menu.label}
              >
                {menu.icon}
                {sidebarOpen && <span className="ml-3">{menu.label}</span>}
                {menu.key === 'notifications' && unreadCount > 0 && sidebarOpen && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {sidebarOpen && user && (
          <div className="p-4 border-t border-gray-100">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                <User className="w-5 h-5 text-primary-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-800 truncate">{user.name}</p>
                <p className="text-xs text-gray-500 truncate">{roleNames[user.role]}</p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                title="退出登录"
              >
                <LogOut className="w-4 h-4 text-gray-500" />
              </button>
            </div>
          </div>
        )}
      </aside>

      <div className={`flex-1 flex flex-col ${sidebarOpen ? 'md:ml-64' : 'md:ml-20'}`}>
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              <Menu className="w-5 h-5 text-gray-600" />
            </button>
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索项目、捐赠..."
                className="pl-10 pr-4 py-2 bg-gray-100 border-none rounded-lg text-sm focus:ring-2 focus:ring-primary-500 w-64"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs flex items-center justify-center rounded-full">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            <div className="relative md:hidden">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg"
              >
                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                  <User className="w-4 h-4 text-primary-600" />
                </div>
              </button>
              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="font-medium text-gray-800">{user?.name}</p>
                    <p className="text-xs text-gray-500">{user && roleNames[user.role]}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    退出登录
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
