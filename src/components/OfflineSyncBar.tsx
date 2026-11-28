import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { getAuthToken } from '../lib/api.ts';
import {
  getQueuedMutations,
  OfflineMutationItem,
  syncOfflineMutations,
} from '../lib/offlineStore.ts';

interface OfflineSyncBarProps {
  onSynced?: () => Promise<void> | void;
}

export const OfflineSyncBar: React.FC<OfflineSyncBarProps> = ({ onSynced }) => {
  const isOnline = useOnlineStatus();
  const [queued, setQueued] = useState<OfflineMutationItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [justSyncedCount, setJustSyncedCount] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  const refreshQueue = useCallback(async () => {
    const items = await getQueuedMutations();
    setQueued(items);
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const result = await syncOfflineMutations(getAuthToken);
      await refreshQueue();
      if (result.synced > 0) {
        setJustSyncedCount(result.synced);
        if (onSynced) await onSynced();
        setTimeout(() => setJustSyncedCount(null), 5000);
      }
    } finally {
      setSyncing(false);
    }
  }, [onSynced, refreshQueue]);

  useEffect(() => {
    void refreshQueue();

    const onQueueChanged = () => {
      void refreshQueue();
    };
    const onSyncedEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ synced?: number }>).detail;
      void refreshQueue();
      if (detail?.synced) {
        setJustSyncedCount(detail.synced);
        if (onSynced) void onSynced();
        setTimeout(() => setJustSyncedCount(null), 5000);
      }
    };
    const onOnlineEvent = () => {
      void handleSyncNow();
    };
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } | null;
      if (data?.type === 'OFFLINE_QUEUE_UPDATED') {
        void refreshQueue();
      } else if (data?.type === 'OFFLINE_SYNC_COMPLETE') {
        void refreshQueue();
        if (onSynced) void onSynced();
      }
    };

    window.addEventListener('aabe-offline-queue-changed', onQueueChanged);
    window.addEventListener('aabe-offline-synced', onSyncedEvent);
    window.addEventListener('online', onOnlineEvent);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    return () => {
      window.removeEventListener('aabe-offline-queue-changed', onQueueChanged);
      window.removeEventListener('aabe-offline-synced', onSyncedEvent);
      window.removeEventListener('online', onOnlineEvent);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, [handleSyncNow, onSynced, refreshQueue]);

  if (isOnline && queued.length === 0 && justSyncedCount === null) {
    return null;
  }

  return (
    <div
      className={`border-b px-4 py-2 text-xs ${
        !isOnline
          ? 'bg-amber-50 border-amber-200 text-amber-950'
          : queued.length > 0
          ? 'bg-[#F3EFE6] border-[#D4CEC1] text-[#123524]'
          : 'bg-[#E6F0EA] border-[#C7DCD0] text-[#123524]'
      }`}
    >
      <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-[#B45309] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#1F6E4A] shrink-0" />
          )}
          <span className="font-medium">
            {!isOnline
              ? 'Offline Mode — Cached business data active. New orders & entries are saved safely in IndexedDB.'
              : queued.length > 0
              ? `Back online — ${queued.length} offline business ${queued.length === 1 ? 'entry' : 'entries'} ready to sync.`
              : `Synced ${justSyncedCount} offline ${justSyncedCount === 1 ? 'entry' : 'entries'} to your business records.`}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {queued.length > 0 && (
            <>
              <span className="font-mono-num font-semibold">
                {queued.length} queued
              </span>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="inline-flex items-center gap-1 underline cursor-pointer"
              >
                {expanded ? 'Hide queue' : 'View queue'}
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {isOnline && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void handleSyncNow()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#123524] text-[#FAF8F3] font-semibold rounded-md cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing...' : 'Sync Now'}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {expanded && queued.length > 0 && (
        <div className="max-w-[1160px] mx-auto mt-2 pt-2 border-t border-black/10 space-y-1">
          {queued.map((item) => (
            <div key={item.id} className="flex items-center justify-between text-[11px]">
              <span>• {item.label}</span>
              <span className="font-mono-num opacity-75">
                {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
