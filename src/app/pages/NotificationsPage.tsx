import React from 'react';
import { Package, MessageSquare } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EmptyState, PageTitle } from '../components/page';

export function NotificationsPage() {
  const { notifications, markNotificationRead } = useStore();

  return (
    <div className="pg min-h-screen">
      <PageTitle title="Notifications" sub="Updates on your orders and messages." />
      <div className="pg-wrap pb-24">
        {notifications.length === 0 ? (
          <EmptyState title="All quiet">Order updates and messages will show up here.</EmptyState>
        ) : (
          <div className="pg-card overflow-hidden max-w-4xl">
            {notifications.map((n, idx) => {
              const isOrder = n.type === 'order';
              const Icon = isOrder ? Package : MessageSquare;
              return (
                <button
                  key={n.id}
                  onClick={() => { if (!n.read) markNotificationRead(n.id); }}
                  className="w-full flex items-start gap-3.5 px-5 py-4 text-left cursor-pointer bg-transparent border-none hover:bg-gray-50 transition-colors"
                  style={{
                    background: n.read ? '#fff' : 'color-mix(in srgb, var(--color-brand-green) 3%, transparent)',
                    borderBottom: idx < notifications.length - 1 ? '1px solid var(--color-gray-100)' : 'none',
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: isOrder ? 'color-mix(in srgb, var(--color-brand-green) 10%, transparent)' : 'rgba(37,99,235,0.1)' }}
                  >
                    <Icon className="w-4 h-4" style={{ color: isOrder ? 'var(--color-brand-green)' : '#2563eb' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 leading-snug" style={{ fontWeight: n.read ? 400 : 700 }}>
                      {n.body}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">{n.time}</p>
                  </div>
                  {!n.read && <span className="w-2 h-2 rounded-full bg-brand-green shrink-0 mt-1.5" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
