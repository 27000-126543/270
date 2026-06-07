import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import {
  FolderKanban,
  Plus,
  Search,
  Filter,
  ChevronRight,
  MapPin,
  Tag,
  Users,
  Wallet,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertTriangle
} from 'lucide-react';

const ProjectsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filters, setFilters] = useState({ status: '', category: '', region: '' });
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'education',
    region: '西南地区',
    target_amount: '',
    start_date: '',
    end_date: ''
  });

  useEffect(() => {
    fetchProjects();
  }, [filters]);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      let url = '/projects';
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.category) params.append('category', filters.category);
      if (filters.region) params.append('region', filters.region);
      if (user?.role === 'project_manager') params.append('manager_id', user.id);
      
      if (params.toString()) url += `?${params.toString()}`;
      
      const response = await api.get(url);
      setProjects(response.data.projects || []);
    } catch (err) {
      console.error('获取项目列表失败', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.post('/projects', formData);
      setShowCreateModal(false);
      setFormData({ title: '', description: '', category: 'education', region: '西南地区', target_amount: '', start_date: '', end_date: '' });
      fetchProjects();
      alert(`项目创建成功！\n建议预算：¥${response.data.budget_suggestion.toLocaleString()}\n可持续性评分：${response.data.sustainability_score}分`);
    } catch (err: any) {
      alert(err.response?.data?.error || '创建项目失败');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { class: string; text: string; icon: React.ReactNode }> = {
      pending: { class: 'bg-yellow-100 text-yellow-800', text: '待审批', icon: <Clock className="w-3 h-3" /> },
      approved: { class: 'bg-blue-100 text-blue-800', text: '已批准', icon: <CheckCircle2 className="w-3 h-3" /> },
      active: { class: 'bg-green-100 text-green-800', text: '进行中', icon: <TrendingUp className="w-3 h-3" /> },
      completed: { class: 'bg-gray-100 text-gray-800', text: '已完成', icon: <CheckCircle2 className="w-3 h-3" /> },
      rejected: { class: 'bg-red-100 text-red-800', text: '已拒绝', icon: <AlertTriangle className="w-3 h-3" /> },
      suspended: { class: 'bg-orange-100 text-orange-800', text: '已暂停', icon: <AlertTriangle className="w-3 h-3" /> },
    };
    const info = statusMap[status] || { class: 'bg-gray-100 text-gray-800', text: status, icon: null };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${info.class}`}>
        {info.icon}
        {info.text}
      </span>
    );
  };

  const getRiskBadge = (level: string) => {
    const levelMap: Record<string, string> = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      critical: 'bg-red-100 text-red-800',
    };
    return <span className={`badge ${levelMap[level] || 'badge-gray'}`}>风险: {level === 'low' ? '低' : level === 'medium' ? '中' : level === 'high' ? '高' : '极高'}</span>;
  };

  const categories = [
    { value: 'education', label: '教育支持' },
    { value: 'healthcare', label: '医疗健康' },
    { value: 'disaster_relief', label: '灾害救援' },
    { value: 'poverty_alleviation', label: '扶贫助困' },
    { value: 'environment', label: '环境保护' },
    { value: 'community_development', label: '社区发展' },
  ];

  const regions = ['西南地区', '西北地区', '华北地区', '华南地区', '华东地区', '华中地区', '东北地区'];

  const filteredProjects = projects.filter(p =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const canCreateProject = user?.role === 'project_manager' || user?.role === 'admin';
  const canApproveProject = user?.role === 'admin' || user?.role === 'finance';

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
          <h1 className="text-2xl font-bold text-gray-800">项目管理</h1>
          <p className="text-gray-500 mt-1">共 {filteredProjects.length} 个项目</p>
        </div>
        {canCreateProject && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            新建项目
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="搜索项目名称、描述..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pl-10"
            />
          </div>
          <div className="flex gap-3">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="input-field w-auto"
            >
              <option value="">全部状态</option>
              <option value="pending">待审批</option>
              <option value="active">进行中</option>
              <option value="completed">已完成</option>
              <option value="rejected">已拒绝</option>
            </select>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="input-field w-auto"
            >
              <option value="">全部类型</option>
              {categories.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4">
          {filteredProjects.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FolderKanban className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>暂无项目数据</p>
            </div>
          ) : (
            filteredProjects.map((project) => (
              <div
                key={project.id}
                onClick={() => navigate(`/projects/${project.id}`)}
                className="border border-gray-200 rounded-xl p-5 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-800">{project.title}</h3>
                      {getStatusBadge(project.status)}
                      {getRiskBadge(project.risk_level)}
                    </div>
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{project.description}</p>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                      <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {project.region}</span>
                      <span className="flex items-center gap-1"><Tag className="w-4 h-4" /> {categories.find(c => c.value === project.category)?.label}</span>
                      <span className="flex items-center gap-1"><Users className="w-4 h-4" /> 负责人: {project.manager_name || '-'}</span>
                      {project.sustainability_score !== null && project.sustainability_score !== undefined && (
                        <span className="flex items-center gap-1"><TrendingUp className="w-4 h-4" /> 可持续性: {project.sustainability_score}分</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400 flex-shrink-0 ml-4" />
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-6">
                      <div>
                        <p className="text-xs text-gray-500">目标金额</p>
                        <p className="font-semibold text-gray-800">¥{project.target_amount.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">已筹金额</p>
                        <p className="font-semibold text-green-600">¥{project.current_amount.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">完成进度</p>
                        <p className="font-semibold text-gray-800">{project.progress || 0}%</p>
                      </div>
                    </div>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${project.target_amount > 0 ? (project.current_amount / project.target_amount) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>

                {canApproveProject && project.status === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (confirm('确定批准此项目吗？')) {
                          await api.post(`/projects/${project.id}/approve`);
                          fetchProjects();
                        }
                      }}
                      className="btn-success text-sm px-3 py-1.5"
                    >
                      批准
                    </button>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        const reason = prompt('请输入拒绝原因：');
                        if (reason !== null) {
                          await api.post(`/projects/${project.id}/reject`, { reason });
                          fetchProjects();
                        }
                      }}
                      className="btn-danger text-sm px-3 py-1.5"
                    >
                      拒绝
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">创建新项目</h2>
              <p className="text-gray-500 text-sm mt-1">系统将根据历史数据自动生成预算建议和可持续性评估</p>
            </div>
            <form onSubmit={handleCreateProject} className="p-6 space-y-4">
              <div>
                <label className="label">项目名称 *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="label">项目描述 *</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field min-h-[100px]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">项目类型 *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="input-field"
                    required
                  >
                    {categories.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">实施区域 *</label>
                  <select
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                    className="input-field"
                    required
                  >
                    {regions.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">目标金额 (¥) *</label>
                <input
                  type="number"
                  value={formData.target_amount}
                  onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
                  className="input-field"
                  min="1"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">开始日期</label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">结束日期</label>
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">
                  取消
                </button>
                <button type="submit" className="btn-primary flex-1">
                  创建项目
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectsPage;
