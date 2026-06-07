import React, { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { Users, Plus, Search, CheckCircle, XCircle, Clock, UserCheck } from 'lucide-react';

const BeneficiariesPage: React.FC = () => {
  const { user } = useAuth();
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [formData, setFormData] = useState({
    id_number: '',
    full_name: '',
    gender: '男',
    age: '',
    address: '',
    income_level: '',
    family_members: '',
  });

  useEffect(() => {
    fetchBeneficiaries();
  }, [statusFilter]);

  const fetchBeneficiaries = async () => {
    setLoading(true);
    try {
      let url = '/beneficiaries';
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (params.toString()) url += `?${params.toString()}`;
      
      const response = await api.get(url);
      setBeneficiaries(response.data.beneficiaries || []);
    } catch (err) {
      console.error('获取受益人列表失败', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.post('/beneficiaries', {
        ...formData,
        age: Number(formData.age),
        income_level: Number(formData.income_level),
        family_members: Number(formData.family_members),
      });
      
      if (response.data.poverty_standard_match) {
        alert('申请提交成功！已通过贫困标准校验，等待审核。');
      } else {
        alert('申请已提交，但未达到贫困标准，可能无法通过审核。');
      }
      
      setShowApplyModal(false);
      setFormData({ id_number: '', full_name: '', gender: '男', age: '', address: '', income_level: '', family_members: '' });
      fetchBeneficiaries();
    } catch (err: any) {
      alert(err.response?.data?.error || '申请提交失败');
    }
  };

  const handleApprove = async (id: string) => {
    if (confirm('确定通过此受益人申请吗？')) {
      try {
        await api.put(`/beneficiaries/${id}`, { status: 'approved' });
        fetchBeneficiaries();
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const handleReject = async (id: string) => {
    if (confirm('确定拒绝此受益人申请吗？')) {
      try {
        await api.put(`/beneficiaries/${id}`, { status: 'rejected' });
        fetchBeneficiaries();
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; text: string; icon: React.ReactNode }> = {
      pending: { class: 'bg-yellow-100 text-yellow-800', text: '待审核', icon: <Clock className="w-3 h-3" /> },
      approved: { class: 'bg-blue-100 text-blue-800', text: '已通过', icon: <CheckCircle className="w-3 h-3" /> },
      active: { class: 'bg-green-100 text-green-800', text: '生效中', icon: <UserCheck className="w-3 h-3" /> },
      rejected: { class: 'bg-red-100 text-red-800', text: '已拒绝', icon: <XCircle className="w-3 h-3" /> },
      completed: { class: 'bg-gray-100 text-gray-800', text: '已完成', icon: <CheckCircle className="w-3 h-3" /> },
    };
    const info = map[status] || { class: 'bg-gray-100 text-gray-800', text: status, icon: null };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${info.class}`}>
        {info.icon}
        {info.text}
      </span>
    );
  };

  const filteredBeneficiaries = beneficiaries.filter(b =>
    b.full_name.includes(searchTerm) ||
    b.id_number.includes(searchTerm) ||
    b.user_name?.includes(searchTerm)
  );

  const canApprove = user?.role === 'project_manager' || user?.role === 'admin' || user?.role === 'finance';
  const canApply = user?.role === 'beneficiary' || user?.role === 'admin';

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
          <h1 className="text-2xl font-bold text-gray-800">受益人管理</h1>
          <p className="text-gray-500 mt-1">共 {filteredBeneficiaries.length} 位受益人</p>
        </div>
        {canApply && (
          <button onClick={() => setShowApplyModal(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" />
            提交申请
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="搜索姓名、身份证号..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="approved">已通过</option>
            <option value="active">生效中</option>
            <option value="rejected">已拒绝</option>
          </select>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>姓名</th>
                <th>身份证号</th>
                <th>性别</th>
                <th>年龄</th>
                <th>家庭收入</th>
                <th>贫困标准匹配</th>
                <th>关联项目</th>
                <th>状态</th>
                {canApprove && <th>操作</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredBeneficiaries.length === 0 ? (
                <tr>
                  <td colSpan={canApprove ? 9 : 8} className="text-center py-12 text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    暂无受益人数据
                  </td>
                </tr>
              ) : (
                filteredBeneficiaries.map((b) => (
                  <tr key={b.id}>
                    <td className="font-medium text-gray-800">{b.full_name}</td>
                    <td className="font-mono text-sm text-gray-500">{b.id_number.replace(/^(.{6})(.+)(.{4})$/, '$1********$3')}</td>
                    <td>{b.gender || '-'}</td>
                    <td>{b.age || '-'}</td>
                    <td>¥{b.income_level?.toLocaleString() || 0}/月</td>
                    <td>
                      {b.poverty_standard_match ? (
                        <span className="text-green-600">✓ 符合</span>
                      ) : (
                        <span className="text-red-600">✗ 不符合</span>
                      )}
                    </td>
                    <td className="text-sm text-gray-600">{b.project_title || '-'}</td>
                    <td>{getStatusBadge(b.status)}</td>
                    {canApprove && b.status === 'pending' && (
                      <td>
                        <div className="flex gap-2">
                          <button onClick={() => handleApprove(b.id)} className="text-green-600 hover:text-green-700 text-sm">通过</button>
                          <button onClick={() => handleReject(b.id)} className="text-red-600 hover:text-red-700 text-sm">拒绝</button>
                        </div>
                      </td>
                    )}
                    {canApprove && b.status !== 'pending' && <td>-</td>}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showApplyModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">受益人资格申请</h2>
              <p className="text-gray-500 text-sm mt-1">请如实填写以下信息，系统将自动校验</p>
            </div>
            <form onSubmit={handleApply} className="p-6 space-y-4">
              <div>
                <label className="label">身份证号 *</label>
                <input
                  type="text"
                  value={formData.id_number}
                  onChange={(e) => setFormData({ ...formData, id_number: e.target.value })}
                  className="input-field"
                  placeholder="请输入18位身份证号"
                  required
                />
              </div>
              <div>
                <label className="label">真实姓名 *</label>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">性别</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="input-field"
                  >
                    <option value="男">男</option>
                    <option value="女">女</option>
                  </select>
                </div>
                <div>
                  <label className="label">年龄</label>
                  <input
                    type="number"
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    className="input-field"
                    min="1"
                    max="120"
                  />
                </div>
              </div>
              <div>
                <label className="label">家庭住址</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">月人均收入 (元)</label>
                  <input
                    type="number"
                    value={formData.income_level}
                    onChange={(e) => setFormData({ ...formData, income_level: e.target.value })}
                    className="input-field"
                    min="0"
                  />
                </div>
                <div>
                  <label className="label">家庭人口数</label>
                  <input
                    type="number"
                    value={formData.family_members}
                    onChange={(e) => setFormData({ ...formData, family_members: e.target.value })}
                    className="input-field"
                    min="1"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowApplyModal(false)} className="btn-secondary flex-1">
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

export default BeneficiariesPage;
