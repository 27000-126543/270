import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import {
  Bell,
  Heart,
  FolderKanban,
  AlertTriangle,
  FileCheck,
  TrendingUp,
  Clock,
  CheckCheck,
  Download
} from 'lucide-react';

const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await api.get('/notifications?limit=50');
      setNotifications(response.data.notifications || []);
    } catch (err) {
      console.error('获取通知列表失败', err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(notifications.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    } catch (err) {
      console.error('标记已读失败', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map(n => ({ ...n, is_read: 1 })));
    } catch (err) {
      console.error('全部已读失败', err);
    }
  };

  const getNotificationIcon = (type: string) => {
    const icons: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
      donation: { icon: <Heart className="w-5 h-5" />, color: 'text-pink-600', bg: 'bg-pink-100' },
      project: { icon: <FolderKanban className="w-5 h-5" />, color: 'text-blue-600', bg: 'bg-blue-100' },
      alert: { icon: <AlertTriangle className="w-5 h-5" />, color: 'text-amber-600', bg: 'bg-amber-100' },
      audit: { icon: <FileCheck className="w-5 h-5" />, color: 'text-purple-600', bg: 'bg-purple-100' },
      report: { icon: <TrendingUp className="w-5 h-5" />, color: 'text-green-600', bg: 'bg-green-100' },
    };
    return icons[type] || { icon: <Bell className="w-5 h-5" />, color: 'text-gray-600', bg: 'bg-gray-100' };
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      donation: '捐赠通知',
      project: '项目通知',
      alert: '预警通知',
      audit: '审计通知',
      report: '报表通知',
    };
    return labels[type] || '系统通知';
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleNotificationClick = (notif: any) => {
    if (!notif.is_read) {
      markAsRead(notif.id);
    }
    if (notif.related_id) {
      if (notif.type === 'project' || notif.type === 'donation') {
        navigate(`/projects/${notif.related_id}`);
      } else if (notif.type === 'audit') {
        navigate('/audits');
      } else if (notif.type === 'disbursement') {
        navigate('/disbursements');
      }
    }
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
          <h1 className="text-2xl font-bold text-gray-800">消息中心</h1>
          <p className="text-gray-500 mt-1">
            共 {notifications.length} 条通知，{unreadCount} 条未读
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllAsRead} className="btn-secondary flex items-center gap-2 text-sm">
            <CheckCheck className="w-4 h-4" />
            全部标记已读
          </button>
        )}
      </div>

      <div className="card">
        {notifications.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <Bell className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-lg">暂无通知消息</p>
            <p className="text-sm mt-2">当有新的动态时，会在这里显示</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map((notif) => {
              const iconInfo = getNotificationIcon(notif.type);
              return (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`flex items-start gap-4 p-4 hover:bg-gray-50 cursor-pointer transition-colors ${!notif.is_read ? 'bg-blue-50/50' : ''}`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${iconInfo.bg} ${iconInfo.color}`}>
                    {iconInfo.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${iconInfo.bg} ${iconInfo.color}`}>
                        {getTypeLabel(notif.type)}
                      </span>
                      {!notif.is_read && (
                        <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                      )}
                    </div>
                    <h4 className={`font-medium ${!notif.is_read ? 'text-gray-900' : 'text-gray-700'}`}>
                      {notif.title}
                    </h4>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{notif.content}</p>
                    <div className="flex items-center gap-4 mt-2">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {notif.created_at?.replace('T', ' ').slice(0, 16)}
                      </span>
                      {notif.voucher_url && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                          className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          下载凭证
                        </button>
                      )}
                    </div>
                  </div>
                  {!notif.is_read && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        markAsRead(notif.id);
                      }}
                      className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded hover:bg-gray-100"
                    >
                      标记已读
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
