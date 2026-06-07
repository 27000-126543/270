import React, { useState, useEffect } from 'react';
import api from '../api';
import { BarChart3, Download, Calendar, TrendingUp, FileText } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LineChart, Line } from 'recharts';

const ReportsPage: React.FC = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [comparison, setComparison] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('');

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const [reportsRes, compRes] = await Promise.all([
        api.get('/reports/monthly'),
        api.get('/reports/comparison'),
      ]);
      setReports(reportsRes.data.reports || []);
      setComparison(compRes.data.comparison || {});
    } catch (err) {
      console.error('获取报表数据失败', err);
    } finally {
      setLoading(false);
    }
  };

  const generateMonthly = async () => {
    if (confirm('确定要生成本月度报表吗？')) {
      try {
        await api.post('/reports/generate-monthly');
        fetchReports();
        alert('月度报表生成成功！');
      } catch (err) {
        alert('生成失败');
      }
    }
  };

  const chartData = Object.entries(comparison).map(([month, data]: [string, any]) => {
    const avgBudget = data.reduce((sum: number, d: any) => sum + (d.budget_execution_rate || 0), 0) / (data.length || 1);
    const avgEfficiency = data.reduce((sum: number, d: any) => sum + (d.fund_efficiency_score || 0), 0) / (data.length || 1);
    const avgSatisfaction = data.reduce((sum: number, d: any) => sum + (d.beneficiary_satisfaction || 0), 0) / (data.length || 1);
    return {
      month,
      预算执行率: Math.round(avgBudget),
      资金效率: Math.round(avgEfficiency),
      受益人满意度: Math.round(avgSatisfaction),
    };
  }).sort((a, b) => a.month.localeCompare(b.month));

  const projectChartData = reports.slice(0, 10).map((r) => ({
    name: r.project_title?.slice(0, 8) || '未知',
    预算执行率: r.budget_execution_rate || 0,
    资金效率: r.fund_efficiency_score || 0,
    受益人满意度: r.beneficiary_satisfaction || 0,
  }));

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
          <h1 className="text-2xl font-bold text-gray-800">统计报表</h1>
          <p className="text-gray-500 mt-1">每月1号自动生成月度统计报表</p>
        </div>
        <button onClick={generateMonthly} className="btn-primary flex items-center gap-2">
          <FileText className="w-5 h-5" />
          生成本月报表
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">报表总数</p>
              <p className="text-2xl font-bold text-gray-800">{reports.length}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">平均预算执行率</p>
              <p className="text-2xl font-bold text-green-600">
                {reports.length > 0 ? Math.round(reports.reduce((s, r) => s + (r.budget_execution_rate || 0), 0) / reports.length) : 0}%
              </p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">平均资金效率</p>
              <p className="text-2xl font-bold text-purple-600">
                {reports.length > 0 ? Math.round(reports.reduce((s, r) => s + (r.fund_efficiency_score || 0), 0) / reports.length) : 0}
              </p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">平均受益人满意度</p>
              <p className="text-2xl font-bold text-amber-600">
                {reports.length > 0 ? Math.round(reports.reduce((s, r) => s + (r.beneficiary_satisfaction || 0), 0) / reports.length) : 0}%
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">月度趋势对比</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData.length > 0 ? chartData : [
                { month: '2024-01', 预算执行率: 65, 资金效率: 78, 受益人满意度: 85 },
                { month: '2024-02', 预算执行率: 72, 资金效率: 75, 受益人满意度: 82 },
                { month: '2024-03', 预算执行率: 68, 资金效率: 82, 受益人满意度: 88 },
                { month: '2024-04', 预算执行率: 75, 资金效率: 80, 受益人满意度: 86 },
                { month: '2024-05', 预算执行率: 70, 资金效率: 85, 受益人满意度: 84 },
                { month: '2024-06', 预算执行率: 78, 资金效率: 83, 受益人满意度: 89 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="预算执行率" stroke="#0ea5e9" strokeWidth={2} />
                <Line type="monotone" dataKey="资金效率" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="受益人满意度" stroke="#8b5cf6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">项目指标对比</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectChartData.length > 0 ? projectChartData : [
                { name: '山区儿童教育', 预算执行率: 68, 资金效率: 82, 受益人满意度: 90 },
                { name: '乡村医疗站建设', 预算执行率: 42, 资金效率: 75, 受益人满意度: 85 },
                { name: '洪涝灾区重建', 预算执行率: 78, 资金效率: 88, 受益人满意度: 92 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="预算执行率" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="资金效率" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="受益人满意度" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">月度报表列表</h3>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>月份</th>
                <th>项目名称</th>
                <th>预算执行率</th>
                <th>资金效率评分</th>
                <th>受益人满意度</th>
                <th>生成时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-500">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    暂无报表数据
                  </td>
                </tr>
              ) : (
                reports.map((report) => (
                  <tr key={report.id}>
                    <td className="font-medium text-gray-800">{report.month}</td>
                    <td>{report.project_title}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="progress-bar w-24">
                          <div className="progress-bar-fill" style={{ width: `${report.budget_execution_rate || 0}%` }}></div>
                        </div>
                        <span className="text-sm">{report.budget_execution_rate || 0}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`font-medium ${(report.fund_efficiency_score || 0) >= 80 ? 'text-green-600' : (report.fund_efficiency_score || 0) >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                        {report.fund_efficiency_score || 0}
                      </span>
                    </td>
                    <td>{report.beneficiary_satisfaction || 0}%</td>
                    <td className="text-gray-500 text-sm">{report.generated_at?.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      <button className="text-primary-600 hover:text-primary-700 text-sm flex items-center gap-1">
                        <Download className="w-4 h-4" />
                        下载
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

export default ReportsPage;
