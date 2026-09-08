import React, { useState, useEffect } from 'react';
import { Bell, BellOff, Check, CheckSquare, Clock, ShoppingBag, UserCheck, AlertTriangle, AlertCircle, X } from 'lucide-react';
import { Notification } from '../../types';
import { notificationService } from '../../services/api';
import { useToast } from '../common/Toast';

interface NotificationsPanelProps {
  onClose: () => void;
  onUnreadChange: (count: number) => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({ onClose, onUnreadChange }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const loadNotifications = async () => {
    try {
      const data = await notificationService.list();
      setNotifications(data);
      const unread = data.filter(n => !n.is_read).length;
      onUnreadChange(unread);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    // Poll every 30 seconds for new alerts
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkRead = async (id: number) => {
    try {
      await notificationService.markRead(id);
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, is_read: true } : n)
      );
      const unreadCount = notifications.filter(n => n.id !== id ? !n.is_read : false).length;
      onUnreadChange(unreadCount);
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      onUnreadChange(0);
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to mark all as read.', 'error');
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'order_status':
      case 'new_order':
        return <ShoppingBag className="w-4 h-4 text-emerald-600" />;
      case 'new_customer':
        return <UserCheck className="w-4 h-4 text-blue-600" />;
      case 'low_stock':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      case 'out_of_stock':
      case 'expired':
        return <AlertCircle className="w-4 h-4 text-rose-600" />;
      default:
        return <Bell className="w-4 h-4 text-gray-500" />;
    }
  };

  const getNotificationBg = (type: string, isRead: boolean) => {
    if (isRead) return 'bg-white';
    switch (type) {
      case 'low_stock': return 'bg-amber-500/5 hover:bg-amber-500/10';
      case 'out_of_stock':
      case 'expired': return 'bg-rose-500/5 hover:bg-rose-500/10';
      case 'new_order':
      case 'order_status': return 'bg-emerald-500/5 hover:bg-emerald-500/10';
      default: return 'bg-blue-500/5 hover:bg-blue-500/10';
    }
  };

  return (
    <>
      {/* Background click overlay */}
      <div className="fixed inset-0 z-40" onClick={onClose}></div>
      
      {/* Popover container */}
      <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-150 rounded-3xl shadow-xl z-50 flex flex-col max-h-[480px] overflow-hidden animate-fade-in">
        
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2">
            <span className="font-black text-gray-800 text-sm">Alerts & Notifications</span>
            {notifications.some(n => !n.is_read) && (
              <span className="bg-rose-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                New
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {notifications.some(n => !n.is_read) && (
              <button
                onClick={handleMarkAllRead}
                className="text-[10px] text-emerald-600 hover:text-emerald-700 font-extrabold flex items-center gap-0.5 px-2 py-1 rounded hover:bg-emerald-50 cursor-pointer"
                title="Mark all as read"
              >
                <CheckSquare className="w-3 h-3" />
                Read All
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-1 hover:bg-gray-200 rounded-full text-gray-400 hover:text-gray-600 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 min-h-[150px]">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-gray-400 font-bold tracking-wider animate-pulse">
              Fetching fresh store updates...
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-gray-400 space-y-2">
              <BellOff className="w-8 h-8 text-gray-300" />
              <p className="text-xs font-semibold">No notifications to display</p>
            </div>
          ) : (
            notifications.map((notif) => (
              <div 
                key={notif.id}
                className={`p-4 flex gap-3 text-xs transition-colors hover:bg-slate-50 ${getNotificationBg(notif.type, notif.is_read)}`}
              >
                {/* Icon wrapper */}
                <div className={`p-2 rounded-xl h-max ${notif.is_read ? 'bg-gray-100' : 'bg-white shadow-sm border border-gray-100'}`}>
                  {getNotificationIcon(notif.type)}
                </div>

                {/* Text details */}
                <div className="flex-1 space-y-1 pr-1.5 min-w-0">
                  <div className="flex justify-between items-start gap-1">
                    <p className={`font-extrabold text-gray-800 truncate ${notif.is_read ? 'font-semibold text-gray-700' : ''}`}>
                      {notif.title}
                    </p>
                    {!notif.is_read && (
                      <button
                        onClick={() => handleMarkRead(notif.id)}
                        className="text-emerald-600 hover:text-emerald-700 p-0.5 rounded hover:bg-emerald-50 cursor-pointer flex-shrink-0"
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-gray-500 leading-normal font-semibold font-medium break-words">
                    {notif.message}
                  </p>
                  <p className="text-[9px] text-gray-400 font-bold flex items-center gap-1 pt-0.5">
                    <Clock className="w-3 h-3 text-gray-350" />
                    {new Date(notif.created_at).toLocaleDateString()} {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};
