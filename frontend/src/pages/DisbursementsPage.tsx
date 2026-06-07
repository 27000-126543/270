import React, { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { Wallet, Plus, Search, AlertTriangle, CheckCircle2, Clock, Lock, Settings, FileText } from 'lucide-react';

const DisbursementsPage: React.FC = () => {
  const { user } = useAuth();
  const [disbursements, setDisbursements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  const [formData, setFormData] = useState({
    project_id: '',
    milestone_id: '',
    amount: '',
    execution_report_url: '',
  });

  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    fetchDisbursements();
    fetchProjects();
  }, [statusFilter]);

  const fetchDisbursements = async () => {
    setLoading(true);
    try {
      let url = '/disbursements';
      if (statusFilter) url += `?status=${statusFilter}`;
      const response = await api.get(url);
      setDisbursements(response.data.disbursements || []);
    } catch (err) {
      console.error('获取拨款记录失败', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await api.get('/projects?status=active');
      setProjects(response.data.projects || []);
    } catch (err) {
      console.error('获取项目列表失败', err);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.post('/disbursements', {
        ...formData,
        amount: Number(formData.amount),
      });
      
      if (response.data.is_locked) {
        alert(`拨款申请已提交，但预算偏差${response.data.budget_deviation}%超过阈值，已被锁定等待审核。`);
      } else {
        alert('拨款申请已提交，等待受益人确认。');
      }
      
      setShowCreateModal(false);
      setFormData({ project_id: '', milestone_id: '', amount: '', execution_report_url: '' });
      fetchDisbursements();
    } catch (err: any) {
      alert(err.response?.data?.error || '申请提交失败');
    }
  };

  const handleBeneficiaryConfirm = async (id: string) => {
    if (confirm('确认收到此笔拨款吗？')) {
      try {
        await api.post(`/disbursements/${id}/beneficiary-confirm`);
        fetchDisbursements();
        alert('确认成功');
      } catch (err: any) {
        alert(err.response?.data?.error || '操作失败');
      }
    }
  };

  const handleApprove = async (id: string) => {
    if (confirm('确定批准此笔拨款吗？')) {
      try {
        await api.post(`/disbursements/${id}/approve`);
        fetchDisbursements();
        alert('拨款已批准');
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const handleUnlock = async (id: string) => {
    if (confirm('确定解锁此笔拨款吗？')) {
      try {
        await api.post(`/disbursements/${id}/unlock`);
        fetchDisbursements();
        alert('拨款已解锁');
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const getStatusBadge = (status: string, deviation: number) => {
    const map: Record<string, { class: string; text: string; icon: React.ReactNode }> = {
      pending: { class: 'bg-yellow-100 text-yellow-800', text: '待确认', icon: <Clock className="w-3 h-3" /> },
      beneficiary_confirmed: { class: 'bg-blue-100 text-blue-800', text: '已确认待审批', icon: <CheckCircle2 className="w-3 h-3" /> },
      approved: { class: 'bg-green-100 text-green-800', text: '已批准', icon: <CheckCircle2 className="w-3 h-3" /> },
      completed: { class: 'bg-gray-100 text-gray-800', text: '已完成', icon: <CheckCircle2 className="w-3 h-3" /> },
      rejected: { class: 'bg-red-100 text-red-800', text: '已拒绝', icon: <AlertTriangle className="w-3 h-3" /> },
      locked: { class: 'bg-orange-100 text-orange-800', text: '已锁定', icon: <Lock className="w-3 h-3" /> },
    };
    const info = map[status] || { class: 'bg-gray-100 text-gray-800', text: status, icon: null };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${info.class}`}>
        {info.icon}
        {info.text}
      </span>
    );
  };

  const canCreate = user?.role === 'finance' || user?.role === 'admin' || user?.role === 'project_manager';
  const canBeneficiaryConfirm = user?.role === 'beneficiary' || user?.role === 'admin';
  const canApprove = user?.role === 'finance' || user?.role === 'admin';
  const canUnlock = user?.role === 'finance' || user?.role === 'admin';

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
          <h1 className="text-2xl font-bold text-gray-800">拨款管理</h1>
          <p className="text-gray-500 mt-1">共 {disbursements.length} 笔拨款记录</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowCreateModal(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" />
            申请拨款
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-gray-500 text-sm">待确认</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">{disbursements.filter(d => d.status === 'pending').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">待审批</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{disbursements.filter(d => d.status === 'beneficiary_confirmed').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">已锁定</p>
          <p className="text-2xl font-bold text-orange-600 mt-1">{disbursements.filter(d => d.status === 'locked').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">已完成总额</p>
          <p className="text-2xl font-bold text-green-600 mt-1">
            ¥{disbursements.filter(d => d.status === 'approved' || d.status === 'completed').reduce((sum, d) => sum + d.amount, 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center gap-4 mb-6">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="">全部状态</option>
            <option value="pending">待确认</option>
            <option value="beneficiary_confirmed">待审批</option>
            <option value="locked">已锁定</option>
            <option value="approved">已批准</option>
            <option value="completed">已完成</option>
          </select>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>拨款编号</th>
                <th>项目名称</th>
                <th>金额</th>
                <th>预算偏差</th>
                <th>状态</th>
                <th>申请时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {disbursements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500">
                    <Wallet className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    暂无拨款记录
                  </td>
                </tr>
              ) : (
                disbursements.map((d) => (
                  <tr key={d.id}>
                    <td className="font-mono text-sm text-gray-500">#{d.id.slice(0, 8).toUpperCase()}</td>
                    <td className="font-medium text-gray-800">{d.project_title}</td>
                    <td className="font-semibold text-green-600">¥{d.amount.toLocaleString()}</td>
                    <td>
                      <span className={Math.abs(d.budget_deviation) > 10 ? 'text-red-600 font-medium' : 'text-gray-600'}>
                        {d.budget_deviation > 0 ? '+' : ''}{d.budget_deviation}%
                      </span>
                    </td>
                    <td>{getStatusBadge(d.status, d.budget_deviation)}</td>
                    <td className="text-gray-500 text-sm">{d.created_at?.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      <div className="flex gap-2">
                        {canBeneficiaryConfirm && d.status === 'pending' && (
                          <button onClick={() => handleBeneficiaryConfirm(d.id)} className="text-green-600 hover:text-green-700 text-sm">确认</button>
                        )}
                        {canApprove && d.status === 'beneficiary_confirmed' && (
                          <button onClick={() => handleApprove(d.id)} className="text-green-600 hover:text-green-700 text-sm">批准</button>
                        )}
                        {canUnlock && d.status === 'locked' && (
                          <button onClick={() => handleUnlock(d.id)} className="text-orange-600 hover:text-orange-700 text-sm">解锁</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">申请拨款</h2>
              <p className="text-gray-500 text-sm mt-1">系统将自动计算预算偏差并预警</p>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="label">选择项目 *</label>
                <select
                  value={formData.project_id}
                  onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                  className="input-field"
                  required
                >
                  <option value="">请选择项目</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">申请金额 (¥) *</label>
                <input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="input-field"
                  min="1"
                  required
                />
              </div>
              <div>
                <label className="label">执行报告链接</label>
                <input
                  type="url"
                  value={formData.execution_report_url}
                  onChange={(e) => setFormData({ ...formData, execution_report_url: e.target.value })}
                  className="input-field"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">
                  取消
                </button>
                <button type="submit" className="btn-primary flex-1">
                  提交申请
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DisbursementsPage;
