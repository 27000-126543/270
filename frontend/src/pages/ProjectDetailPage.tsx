import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft,
  MapPin,
  Tag,
  Users,
  Wallet,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Image as ImageIcon,
  FileText,
  Download,
  BarChart3
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState<any>(null);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [photos, setPhotos] = useState<any[]>([]);
  const [fundFlow, setFundFlow] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [donateAmount, setDonateAmount] = useState('');

  useEffect(() => {
    fetchProjectDetail();
  }, [id]);

  const fetchProjectDetail = async () => {
    setLoading(true);
    try {
      const [projectRes, fundFlowRes, metricsRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get(`/projects/${id}/fund-flow`),
        api.get(`/reports/${id}/metrics`),
      ]);

      setProject(projectRes.data.project);
      setMilestones(projectRes.data.milestones || []);
      setPhotos(projectRes.data.photos || []);
      setFundFlow(fundFlowRes.data.fund_flow || []);
      setMetrics(metricsRes.data);
    } catch (err) {
      console.error('获取项目详情失败', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.post('/donations', {
        project_id: id,
        amount: Number(donateAmount),
        payment_method: '在线支付'
      });
      alert(`捐赠成功！\n捐赠证书已生成：${response.data.certificate_url}`);
      setShowDonateModal(false);
      setDonateAmount('');
      fetchProjectDetail();
    } catch (err: any) {
      alert(err.response?.data?.error || '捐赠失败');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { class: string; text: string }> = {
      pending: { class: 'bg-yellow-100 text-yellow-800', text: '待审批' },
      approved: { class: 'bg-blue-100 text-blue-800', text: '已批准' },
      active: { class: 'bg-green-100 text-green-800', text: '进行中' },
      completed: { class: 'bg-gray-100 text-gray-800', text: '已完成' },
      rejected: { class: 'bg-red-100 text-red-800', text: '已拒绝' },
    };
    const info = statusMap[status] || { class: 'bg-gray-100 text-gray-800', text: status };
    return <span className={`px-3 py-1 rounded-full text-sm font-medium ${info.class}`}>{info.text}</span>;
  };

  const getMilestoneStatusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: 'badge-gray',
      in_progress: 'badge-info',
      completed: 'badge-success',
      approved: 'badge-success',
    };
    return <span className={`badge ${map[status] || 'badge-gray'}`}>{status}</span>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">项目不存在</p>
        <button onClick={() => navigate('/projects')} className="btn-primary mt-4">返回项目列表</button>
      </div>
    );
  }

  const fundFlowData = [
    { name: '已拨付', value: project.current_amount * 0.65, color: '#10b981' },
    { name: '待拨付', value: project.current_amount * 0.35, color: '#f59e0b' },
  ];

  const categories: Record<string, string> = {
    education: '教育支持',
    healthcare: '医疗健康',
    disaster_relief: '灾害救援',
    poverty_alleviation: '扶贫助困',
    environment: '环境保护',
    community_development: '社区发展',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/projects')} className="p-2 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-gray-800">{project.title}</h1>
            {getStatusBadge(project.status)}
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-gray-500">
            <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {project.region}</span>
            <span className="flex items-center gap-1"><Tag className="w-4 h-4" /> {categories[project.category]}</span>
            <span className="flex items-center gap-1"><Users className="w-4 h-4" /> 负责人: {project.manager_name}</span>
            <span className="flex items-center gap-1"><TrendingUp className="w-4 h-4" /> 可持续性评分: {project.sustainability_score}分</span>
          </div>
        </div>
        {user?.role === 'donor' && project.status === 'active' && (
          <button onClick={() => setShowDonateModal(true)} className="btn-primary flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            立即捐赠
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-gray-500 text-sm">目标金额</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">¥{project.target_amount.toLocaleString()}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">已筹金额</p>
          <p className="text-2xl font-bold text-green-600 mt-1">¥{project.current_amount.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">完成 {project.target_amount > 0 ? Math.round((project.current_amount / project.target_amount) * 100) : 0}%</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">项目进度</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{project.progress || 0}%</p>
          <div className="progress-bar mt-2">
            <div className="progress-bar-fill" style={{ width: `${project.progress || 0}%` }}></div>
          </div>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">预算建议</p>
          <p className="text-2xl font-bold text-purple-600 mt-1">¥{(project.budget_suggestion || 0).toLocaleString()}</p>
        </div>
      </div>

      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {[
            { key: 'overview', label: '项目概览' },
            { key: 'milestones', label: '里程碑' },
            { key: 'fund-flow', label: '资金流向' },
            { key: 'photos', label: '现场照片' },
            { key: 'reports', label: '数据报表' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab.key
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">项目介绍</h3>
            <p className="text-gray-600 leading-relaxed">{project.description}</p>
            
            <div className="mt-6 pt-6 border-t border-gray-100">
              <h4 className="font-medium text-gray-800 mb-3">关键指标</h4>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-xl">
                  <p className="text-2xl font-bold text-blue-600">{metrics?.budget_execution_rate || 0}%</p>
                  <p className="text-sm text-gray-500 mt-1">预算执行率</p>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-xl">
                  <p className="text-2xl font-bold text-green-600">{metrics?.fund_efficiency_score || 0}</p>
                  <p className="text-sm text-gray-500 mt-1">资金效率评分</p>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-xl">
                  <p className="text-2xl font-bold text-purple-600">{metrics?.beneficiary_satisfaction || 0}%</p>
                  <p className="text-sm text-gray-500 mt-1">受益人满意度</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">资金分布</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={fundFlowData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {fundFlowData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `¥${value.toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'milestones' && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">项目里程碑</h3>
          <div className="space-y-4">
            {milestones.length === 0 ? (
              <p className="text-gray-500 text-center py-8">暂无里程碑数据</p>
            ) : (
              milestones.map((milestone, index) => (
                <div key={milestone.id} className="flex items-start gap-4 p-4 border border-gray-200 rounded-xl">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    milestone.status === 'completed' || milestone.status === 'approved'
                      ? 'bg-green-100 text-green-600'
                      : milestone.status === 'in_progress'
                      ? 'bg-blue-100 text-blue-600'
                      : 'bg-gray-100 text-gray-500'
                  }`}>
                    {milestone.status === 'completed' || milestone.status === 'approved'
                      ? <CheckCircle2 className="w-5 h-5" />
                      : milestone.status === 'in_progress'
                      ? <Clock className="w-5 h-5" />
                      : <Clock className="w-5 h-5" />
                    }
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-800">{milestone.title}</h4>
                      {getMilestoneStatusBadge(milestone.status)}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{milestone.description || '暂无描述'}</p>
                    <div className="flex items-center gap-6 mt-2 text-sm text-gray-500">
                      <span>进度: {milestone.percentage}%</span>
                      <span>拨款: ¥{milestone.amount.toLocaleString()}</span>
                      {milestone.due_date && <span>截止: {milestone.due_date}</span>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'fund-flow' && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">资金流向记录</h3>
          <div className="relative">
            {fundFlow.length === 0 ? (
              <p className="text-gray-500 text-center py-8">暂无资金流向记录</p>
            ) : (
              <div className="space-y-4">
                {fundFlow.map((flow) => (
                  <div key={flow.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <Wallet className="w-5 h-5 text-primary-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-800">{flow.description}</p>
                        <p className="font-semibold text-green-600">¥{flow.amount.toLocaleString()}</p>
                      </div>
                      <p className="text-sm text-gray-500">
                        从 <span className="font-medium">{flow.from_entity}</span> 到 <span className="font-medium">{flow.to_entity}</span>
                      </p>
                      <p className="text-xs text-gray-400 mt-1">{flow.transaction_date}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'photos' && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800">项目现场照片</h3>
            {(user?.role === 'project_manager' || user?.role === 'admin') && (
              <button className="btn-secondary text-sm flex items-center gap-2">
                <Plus className="w-4 h-4" />
                上传照片
              </button>
            )}
          </div>
          {photos.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <ImageIcon className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>暂无现场照片</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((photo) => (
                <div key={photo.id} className="group relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                  <div className="w-full h-full bg-gradient-to-br from-primary-200 to-primary-400 flex items-center justify-center">
                    <ImageIcon className="w-12 h-12 text-white/60" />
                  </div>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all flex items-end">
                    <div className="p-3 w-full opacity-0 group-hover:opacity-100 transition-opacity">
                      <p className="text-white text-sm">{photo.description || '项目现场照片'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">月度报表</h3>
          <div className="text-center py-12 text-gray-500">
            <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>月报功能开发中...</p>
            <p className="text-sm mt-2">每月1号系统自动生成月度统计报表</p>
          </div>
        </div>
      )}

      {showDonateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">支持项目</h2>
              <p className="text-gray-500 text-sm mt-1">{project.title}</p>
            </div>
            <form onSubmit={handleDonate} className="p-6 space-y-4">
              <div>
                <label className="label">捐赠金额 (¥)</label>
                <input
                  type="number"
                  value={donateAmount}
                  onChange={(e) => setDonateAmount(e.target.value)}
                  className="input-field text-xl"
                  placeholder="请输入捐赠金额"
                  min="1"
                  required
                />
              </div>
              <div className="flex gap-2">
                {[100, 500, 1000, 5000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setDonateAmount(String(amount))}
                    className={`flex-1 py-2 rounded-lg border transition-colors ${
                      donateAmount === String(amount)
                        ? 'border-primary-600 bg-primary-50 text-primary-700'
                        : 'border-gray-200 hover:border-primary-300'
                    }`}
                  >
                    ¥{amount.toLocaleString()}
                  </button>
                ))}
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowDonateModal(false)} className="btn-secondary flex-1">
                  取消
                </button>
                <button type="submit" className="btn-primary flex-1">
                  确认捐赠
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetailPage;
