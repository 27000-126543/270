import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import {
  FolderKanban,
  Heart,
  Users,
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  FileCheck,
  ChevronRight,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';

const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, projectsRes, notifsRes, reportsRes] = await Promise.all([
          api.get('/stats'),
          api.get('/projects?limit=5'),
          api.get('/notifications?limit=5'),
          api.get('/reports/monthly')
        ]);

        setStats(statsRes.data.stats);
        setRecentProjects(projectsRes.data.projects?.slice(0, 5) || []);
        setRecentNotifications(notifsRes.data.notifications || []);

        const reports = reportsRes.data.reports || [];
        const monthlyMap: Record<string, any> = {};
        reports.forEach((r: any) => {
          if (!monthlyMap[r.month]) {
            monthlyMap[r.month] = { month: r.month, count: 0, avgBudget: 0, avgEfficiency: 0 };
          }
          monthlyMap[r.month].count++;
          monthlyMap[r.month].avgBudget += r.budget_execution_rate || 0;
          monthlyMap[r.month].avgEfficiency += r.fund_efficiency_score || 0;
        });

        const monthlyArray = Object.entries(monthlyMap)
          .map(([month, data]: [string, any]) => ({
            month,
            预算执行率: Math.round(data.avgBudget / data.count),
            资金效率: Math.round(data.avgEfficiency / data.count)
          }))
          .sort((a, b) => a.month.localeCompare(b.month))
          .slice(-6);

        setMonthlyData(monthlyArray);
      } catch (err) {
        console.error('获取仪表盘数据失败', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const categoryData = [
    { name: '教育', value: 35, color: '#0ea5e9' },
    { name: '医疗', value: 28, color: '#10b981' },
    { name: '救灾', value: 20, color: '#f59e0b' },
    { name: '扶贫', value: 17, color: '#8b5cf6' },
  ];

  const roleNames: Record<string, string> = {
    admin: '系统管理员',
    project_manager: '项目负责人',
    donor: '捐赠人',
    beneficiary: '受益人',
    finance: '财务主管',
    auditor: '审计员',
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { class: string; text: string }> = {
      pending: { class: 'badge-warning', text: '待审批' },
      approved: { class: 'badge-info', text: '已批准' },
      active: { class: 'badge-success', text: '进行中' },
      completed: { class: 'badge-gray', text: '已完成' },
      rejected: { class: 'badge-danger', text: '已拒绝' },
    };
    const info = statusMap[status] || { class: 'badge-gray', text: status };
    return <span className={`badge ${info.class}`}>{info.text}</span>;
  };

  const getNotificationIcon = (type: string) => {
    const icons: Record<string, React.ReactNode> = {
      donation: <Heart className="w-4 h-4 text-pink-500" />,
      project: <FolderKanban className="w-4 h-4 text-blue-500" />,
      alert: <AlertTriangle className="w-4 h-4 text-amber-500" />,
      audit: <FileCheck className="w-4 h-4 text-purple-500" />,
      report: <TrendingUp className="w-4 h-4 text-green-500" />,
    };
    return icons[type] || <Clock className="w-4 h-4 text-gray-500" />;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">欢迎回来，{user?.name}</h1>
          <p className="text-gray-500 mt-1">{roleNames[user?.role || '']} 工作台</p>
        </div>
        <div className="text-sm text-gray-500">
          {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">项目总数</p>
              <p className="text-3xl font-bold text-gray-800 mt-1">{stats?.project_count || 0}</p>
              <p className="text-green-600 text-sm mt-2 flex items-center gap-1">
                <TrendingUp className="w-4 h-4" />
                较上月 +12%
              </p>
            </div>
            <div className="w-14 h-14 bg-blue-100 rounded-2xl flex items-center justify-center">
              <FolderKanban className="w-7 h-7 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">累计捐赠</p>
              <p className="text-3xl font-bold text-gray-800 mt-1">¥{(stats?.total_donations || 0).toLocaleString()}</p>
              <p className="text-green-600 text-sm mt-2 flex items-center gap-1">
                <TrendingUp className="w-4 h-4" />
                较上月 +8.5%
              </p>
            </div>
            <div className="w-14 h-14 bg-pink-100 rounded-2xl flex items-center justify-center">
              <Heart className="w-7 h-7 text-pink-600" fill="currentColor" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">受益人数</p>
              <p className="text-3xl font-bold text-gray-800 mt-1">{stats?.beneficiary_count || 0}</p>
              <p className="text-green-600 text-sm mt-2 flex items-center gap-1">
                <TrendingUp className="w-4 h-4" />
                较上月 +15%
              </p>
            </div>
            <div className="w-14 h-14 bg-green-100 rounded-2xl flex items-center justify-center">
              <Users className="w-7 h-7 text-green-600" />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-sm">拨款总额</p>
              <p className="text-3xl font-bold text-gray-800 mt-1">¥2,150,000</p>
              <p className="text-amber-600 text-sm mt-2 flex items-center gap-1">
                <TrendingDown className="w-4 h-4" />
                较上月 -3.2%
              </p>
            </div>
            <div className="w-14 h-14 bg-amber-100 rounded-2xl flex items-center justify-center">
              <Wallet className="w-7 h-7 text-amber-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">月度趋势分析</h3>
            <select className="text-sm border border-gray-200 rounded-lg px-3 py-1.5">
              <option>近6个月</option>
              <option>近12个月</option>
            </select>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData.length > 0 ? monthlyData : [
                { month: '2024-01', 预算执行率: 65, 资金效率: 78 },
                { month: '2024-02', 预算执行率: 72, 资金效率: 75 },
                { month: '2024-03', 预算执行率: 68, 资金效率: 82 },
                { month: '2024-04', 预算执行率: 75, 资金效率: 80 },
                { month: '2024-05', 预算执行率: 70, 资金效率: 85 },
                { month: '2024-06', 预算执行率: 78, 资金效率: 83 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="预算执行率" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="资金效率" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-6">项目类型分布</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">最近项目</h3>
            <button className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              查看全部 <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {recentProjects.map((project) => (
              <div key={project.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                    <FolderKanban className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{project.title}</p>
                    <p className="text-xs text-gray-500">{project.region} · {project.category}</p>
                  </div>
                </div>
                <div className="text-right">
                  {getStatusBadge(project.status)}
                  <p className="text-xs text-gray-500 mt-1">¥{project.target_amount.toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">最近通知</h3>
            <button className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              全部已读 <CheckCircle2 className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {(recentNotifications.length > 0 ? recentNotifications : [
              { id: 1, type: 'donation', title: '收到新的捐赠', content: '项目"山区儿童教育"收到 ¥100,000 捐赠', is_read: false, created_at: '2024-06-10 14:30' },
              { id: 2, type: 'project', title: '项目已批准', content: '您的"乡村医疗站建设"项目已获批准', is_read: false, created_at: '2024-06-09 10:15' },
              { id: 3, type: 'alert', title: '预算偏差预警', content: '某项目拨款超出预算 12%', is_read: true, created_at: '2024-06-08 16:45' },
            ]).map((notif: any) => (
              <div key={notif.id} className={`flex items-start gap-3 p-3 rounded-xl ${notif.is_read ? 'bg-white' : 'bg-blue-50'} hover:bg-gray-50 transition-colors cursor-pointer`}>
                <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                  {getNotificationIcon(notif.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-sm ${notif.is_read ? 'text-gray-600' : 'text-gray-800'}`}>{notif.title}</p>
                  <p className="text-xs text-gray-500 truncate">{notif.content}</p>
                  <p className="text-xs text-gray-400 mt-1">{notif.created_at}</p>
                </div>
                {!notif.is_read && <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-2"></div>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
