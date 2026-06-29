import { useState, useEffect, useCallback } from 'react';

const API = '/api';

// Convert base64 VAPID key to Uint8Array
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return new Uint8Array([...raw].map(c => c.charCodeAt(0)));
}

export function usePushNotifications(userId) {
  const [status, setStatus] = useState('idle'); // idle | requesting | granted | denied | unsupported | subscribed
  const [subscription, setSubscription] = useState(null);
  const [error, setError] = useState(null);

  // Check current permission state on mount
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('unsupported');
      return;
    }
    if (Notification.permission === 'granted') {
      // Check if we already have a subscription
      navigator.serviceWorker.ready.then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          if (sub) { setSubscription(sub); setStatus('subscribed'); }
          else setStatus('granted');
        });
      });
    } else if (Notification.permission === 'denied') {
      setStatus('denied');
    } else {
      setStatus('idle');
    }
  }, []);

  const subscribe = useCallback(async (settings = {}) => {
    if (!userId) return;
    setError(null);
    setStatus('requesting');

    try {
      // 1. Register service worker
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      // 2. Request notification permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('denied');
        setError('Notifications were blocked. You can enable them in browser settings.');
        return false;
      }

      // 3. Get VAPID public key from backend
      const vapidRes = await fetch(`${API}/vapid-public-key`);
      const { key: vapidKey } = await vapidRes.json();
      if (!vapidKey) throw new Error('Server is not configured for push notifications');

      // 4. Subscribe to push
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      // 5. Save subscription to backend
      await fetch(`${API}/subscribe/${userId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          notify_daily_reminder: settings.daily_reminder !== false ? 1 : 0,
          notify_risk_spike: settings.risk_spike !== false ? 1 : 0,
        }),
      });

      setSubscription(sub);
      setStatus('subscribed');
      return true;
    } catch (err) {
      console.error('Push subscribe error:', err);
      setError(err.message || 'Failed to enable notifications');
      setStatus('idle');
      return false;
    }
  }, [userId]);

  const unsubscribe = useCallback(async () => {
    if (!subscription) return;
    try {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await fetch(`${API}/subscribe/${userId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      setSubscription(null);
      setStatus('idle');
    } catch (err) {
      setError(err.message);
    }
  }, [subscription, userId]);

  const updateSettings = useCallback(async (settings) => {
    if (!userId) return;
    await fetch(`${API}/subscribe/${userId}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notify_daily_reminder: settings.daily_reminder ? 1 : 0,
        notify_risk_spike: settings.risk_spike ? 1 : 0,
      }),
    });
  }, [userId]);

  return { status, subscription, error, subscribe, unsubscribe, updateSettings };
}
