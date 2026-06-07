import React, { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { Heart, Download, FileText, Search, Calendar } from 'lucide-react';

const DonationsPage: React.FC = () => {
  const { user } = useAuth();
  const [donations, setDonations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchDonations();
  }, []);

  const fetchDonations = async () => {
    setLoading(true);
    try {
      let url = '/donations';
      if (user?.role === 'donor') {
        url += `?donor_id=${user.id}`;
      }
      const response = await api.get(url);
      setDonations(response.data.donations || []);
    } catch (err) {
      console.error('获取捐赠记录失败', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: 'badge-warning',
      completed: 'badge-success',
      refunded: 'badge-gray',
    };
    const textMap: Record<string, string> = {
      pending: '处理中',
      completed: '已完成',
      refunded: '已退款',
    };
    return <span className={`badge ${map[status] || 'badge-gray'}`}>{textMap[status] || status}</span>;
  };

  const totalAmount = donations.filter(d => d.status === 'completed').reduce((sum, d) => sum + d.amount, 0);

  const filteredDonations = donations.filter(d =>
    d.project_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.donor_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">捐赠管理</h1>
        <p className="text-gray-500 mt-1">共 {filteredDonations.length} 笔捐赠记录</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-pink-100 rounded-xl flex items-center justify-center">
              <Heart className="w-6 h-6 text-pink-600" fill="currentColor" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">总捐赠金额</p>
              <p className="text-2xl font-bold text-gray-800">¥{totalAmount.toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">捐赠笔数</p>
              <p className="text-2xl font-bold text-gray-800">{filteredDonations.length}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <Heart className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">已完成捐赠</p>
              <p className="text-2xl font-bold text-green-600">{donations.filter(d => d.status === 'completed').length}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="搜索项目名称、捐赠人..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pl-10"
            />
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>捐赠编号</th>
                {user?.role !== 'donor' && <th>捐赠人</th>}
                <th>项目名称</th>
                <th>金额</th>
                <th>支付方式</th>
                <th>状态</th>
                <th>捐赠时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredDonations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-500">
                    暂无捐赠记录
                  </td>
                </tr>
              ) : (
                filteredDonations.map((donation) => (
                  <tr key={donation.id}>
                    <td className="font-mono text-sm text-gray-500">#{donation.id.slice(0, 8).toUpperCase()}</td>
                    {user?.role !== 'donor' && <td>{donation.donor_name}</td>}
                    <td className="font-medium text-gray-800">{donation.project_title}</td>
                    <td className="font-semibold text-green-600">¥{donation.amount.toLocaleString()}</td>
                    <td>{donation.payment_method || '-'}</td>
                    <td>{getStatusBadge(donation.status)}</td>
                    <td className="text-gray-500 text-sm">{donation.created_at?.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      <button className="text-primary-600 hover:text-primary-700 text-sm flex items-center gap-1">
                        <Download className="w-4 h-4" />
                        证书
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DonationsPage;
