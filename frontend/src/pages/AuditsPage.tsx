import React, { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { FileCheck, Shuffle, Search, AlertTriangle, CheckCircle2, Clock, Target, ListChecks } from 'lucide-react';

const AuditsPage: React.FC = () => {
  const { user } = useAuth();
  const [audits, setAudits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCheckModal, setShowCheckModal] = useState(false);
  const [selectedAudit, setSelectedAudit] = useState<any>(null);
  const [checklist, setChecklist] = useState<any[]>([]);
  const [findings, setFindings] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [riskLevelAfter, setRiskLevelAfter] = useState('low');

  useEffect(() => {
    fetchAudits();
  }, []);

  const fetchAudits = async () => {
    setLoading(true);
    try {
      let url = '/audits';
      if (user?.role === 'auditor') {
        url += `?auditor_id=${user.id}`;
      }
      const response = await api.get(url);
      setAudits(response.data.audits || []);
    } catch (err) {
      console.error('获取审计列表失败', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRandomCheck = async () => {
    if (confirm('确定要发起随机抽查吗？系统将自动选取3个项目进行审计。')) {
      try {
        await api.post('/audits/random-check', { count: 3 });
        fetchAudits();
        alert('随机抽查已发起，共创建3个审计任务。');
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const handleStartAudit = async (audit: any) => {
    try {
      await api.get(`/audits/${audit.id}`).then(res => {
        setSelectedAudit(audit);
        setChecklist(res.data.checklist || []);
        setShowCheckModal(true);
      });
    } catch (err) {
      console.error('获取审计详情失败', err);
    }
  };

  const handleCompleteAudit = async () => {
    if (confirm('确定完成此审计吗？')) {
      try {
        await api.post(`/audits/${selectedAudit.id}/complete`, {
          findings,
          recommendations,
          risk_level_after: riskLevelAfter,
        });
        setShowCheckModal(false);
        fetchAudits();
        alert('审计已完成');
      } catch (err) {
        alert('操作失败');
      }
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; text: string; icon: React.ReactNode }> = {
      pending: { class: 'bg-yellow-100 text-yellow-800', text: '待开始', icon: <Clock className="w-3 h-3" /> },
      in_progress: { class: 'bg-blue-100 text-blue-800', text: '进行中', icon: <Target className="w-3 h-3" /> },
      completed: { class: 'bg-green-100 text-green-800', text: '已完成', icon: <CheckCircle2 className="w-3 h-3" /> },
    };
    const info = map[status] || { class: 'bg-gray-100 text-gray-800', text: status, icon: null };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${info.class}`}>
        {info.icon}
        {info.text}
      </span>
    );
  };

  const getTypeBadge = (type: string) => {
    const map: Record<string, string> = {
      random: 'badge-info',
      targeted: 'badge-warning',
      scheduled: 'badge-gray',
    };
    const textMap: Record<string, string> = {
      random: '随机抽查',
      targeted: '定向审计',
      scheduled: '定期审计',
    };
    return <span className={`badge ${map[type] || 'badge-gray'}`}>{textMap[type] || type}</span>;
  };

  const getRiskBadge = (level: string) => {
    const map: Record<string, string> = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      critical: 'bg-red-100 text-red-800',
    };
    const textMap: Record<string, string> = {
      low: '低风险',
      medium: '中风险',
      high: '高风险',
      critical: '极高风险',
    };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[level] || ''}`}>{textMap[level] || level}</span>;
  };

  const canInitiate = user?.role === 'auditor' || user?.role === 'admin';
  const canAudit = user?.role === 'auditor' || user?.role === 'admin';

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
          <h1 className="text-2xl font-bold text-gray-800">审计管理</h1>
          <p className="text-gray-500 mt-1">共 {audits.length} 个审计任务</p>
        </div>
        {canInitiate && (
          <div className="flex gap-3">
            <button onClick={handleRandomCheck} className="btn-secondary flex items-center gap-2">
              <Shuffle className="w-5 h-5" />
              随机抽查
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <p className="text-gray-500 text-sm">待开始</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">{audits.filter(a => a.status === 'pending').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">进行中</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{audits.filter(a => a.status === 'in_progress').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">已完成</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{audits.filter(a => a.status === 'completed').length}</p>
        </div>
        <div className="card">
          <p className="text-gray-500 text-sm">高风险项目</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{audits.filter(a => a.risk_level_after === 'high' || a.risk_level_after === 'critical').length}</p>
        </div>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>审计编号</th>
                <th>项目名称</th>
                <th>审计类型</th>
                <th>审计员</th>
                <th>审计前风险</th>
                <th>审计后风险</th>
                <th>状态</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {audits.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-gray-500">
                    <FileCheck className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    暂无审计任务
                  </td>
                </tr>
              ) : (
                audits.map((audit) => (
                  <tr key={audit.id}>
                    <td className="font-mono text-sm text-gray-500">#{audit.id.slice(0, 8).toUpperCase()}</td>
                    <td className="font-medium text-gray-800">{audit.project_title}</td>
                    <td>{getTypeBadge(audit.type)}</td>
                    <td>{audit.auditor_name}</td>
                    <td>{audit.risk_level_before ? getRiskBadge(audit.risk_level_before) : '-'}</td>
                    <td>{audit.risk_level_after ? getRiskBadge(audit.risk_level_after) : '-'}</td>
                    <td>{getStatusBadge(audit.status)}</td>
                    <td className="text-gray-500 text-sm">{audit.created_at?.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      {canAudit && audit.status !== 'completed' && (
                        <button
                          onClick={() => handleStartAudit(audit)}
                          className="text-primary-600 hover:text-primary-700 text-sm"
                        >
                          {audit.status === 'pending' ? '开始审计' : '继续审计'}
                        </button>
                      )}
                      {audit.status === 'completed' && (
                        <span className="text-gray-400 text-sm">已完成</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCheckModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-800">执行审计</h2>
              <p className="text-gray-500 text-sm mt-1">{selectedAudit?.project_title}</p>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <h3 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-primary-600" />
                  审查清单
                </h3>
                <div className="space-y-3">
                  {checklist.map((item, index) => (
                    <div key={item.id} className="p-4 border border-gray-200 rounded-xl">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium text-gray-800">{item.item}</p>
                          <p className="text-sm text-gray-500 mt-1">{item.description}</p>
                        </div>
                        <select
                          value={item.status}
                          onChange={(e) => {
                            const newChecklist = [...checklist];
                            newChecklist[index].status = e.target.value;
                            setChecklist(newChecklist);
                          }}
                          className="input-field text-sm w-auto"
                        >
                          <option value="pending">待检查</option>
                          <option value="pass">通过</option>
                          <option value="fail">不通过</option>
                          <option value="na">不适用</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">审计发现</label>
                <textarea
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  className="input-field min-h-[100px]"
                  placeholder="请描述审计过程中发现的问题..."
                />
              </div>

              <div>
                <label className="label">整改建议</label>
                <textarea
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  className="input-field min-h-[80px]"
                  placeholder="请提出整改建议..."
                />
              </div>

              <div>
                <label className="label">审计后风险等级</label>
                <select
                  value={riskLevelAfter}
                  onChange={(e) => setRiskLevelAfter(e.target.value)}
                  className="input-field"
                >
                  <option value="low">低风险</option>
                  <option value="medium">中风险</option>
                  <option value="high">高风险</option>
                  <option value="critical">极高风险</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button onClick={() => setShowCheckModal(false)} className="btn-secondary flex-1">
                  取消
                </button>
                <button onClick={handleCompleteAudit} className="btn-primary flex-1">
                  完成审计
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditsPage;
