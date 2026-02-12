// frontend/src/App.js
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import pushService from './services/pushNotificationService';
import './App.css';

function App() {
  const [isSupported, setIsSupported] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState('default');
  const [subscriptionCount, setSubscriptionCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [notificationTitle, setNotificationTitle] = useState('Test Notification');
  const [notificationBody, setNotificationBody] = useState('Hello from React!');
  const [logs, setLogs] = useState([]);

  // Add log entry
  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timestamp}] ${message}`, ...prev].slice(0, 10));
  };

  // Initialize on component mount
  useEffect(() => {
    const initializePushNotifications = async () => {
      // Check if Push API is supported
      const supported = pushService.constructor.isSupported();
      setIsSupported(supported);
      
      if (!supported) {
        addLog('❌ Web Push API not supported in this browser', 'error');
        return;
      }

      addLog('✅ Web Push API is supported');
      
      // Check current notification permission
      setNotificationPermission(Notification.permission);
      addLog(`📋 Notification permission: ${Notification.permission}`);

      // Initialize push service
      setLoading(true);
      const initialized = await pushService.initialize();
      setLoading(false);
      
      if (initialized) {
        // Check subscription status
        const subscribed = await pushService.updateSubscriptionStatus();
        setIsSubscribed(subscribed);
        
        if (subscribed) {
          addLog('🔔 Already subscribed to notifications');
        }
        
        // Get subscription count from server
        fetchSubscriptionCount();
      }
    };

    initializePushNotifications();
  }, []);

  // Fetch subscription count from server
  const fetchSubscriptionCount = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/subscriptions');
      setSubscriptionCount(response.data.count);
    } catch (error) {
      console.error('Failed to fetch subscription count:', error);
    }
  };

  // Subscribe to notifications
  const handleSubscribe = async () => {
    setLoading(true);
    addLog('📨 Requesting notification permission...');
    
    const result = await pushService.subscribeToNotifications();
    
    if (result.success) {
      setIsSubscribed(true);
      setNotificationPermission('granted');
      addLog('✅ Successfully subscribed to notifications!');
      fetchSubscriptionCount();
    } else {
      addLog(`❌ Subscription failed: ${result.error}`, 'error');
    }
    
    setLoading(false);
  };

  // Unsubscribe from notifications
  const handleUnsubscribe = async () => {
    setLoading(true);
    addLog('🗑️ Unsubscribing from notifications...');
    
    const result = await pushService.unsubscribeFromNotifications();
    
    if (result.success) {
      setIsSubscribed(false);
      addLog('✅ Successfully unsubscribed');
      fetchSubscriptionCount();
    } else {
      addLog(`❌ Unsubscribe failed: ${result.error}`, 'error');
    }
    
    setLoading(false);
  };

  // Send test notification
  const handleSendNotification = async () => {
    if (!notificationTitle || !notificationBody) {
      addLog('⚠️ Please enter both title and body', 'warning');
      return;
    }

    setLoading(true);
    addLog(`📤 Sending notification: "${notificationTitle}"`);

    try {
      const response = await axios.post('http://localhost:5000/api/send-notification', {
        title: notificationTitle,
        body: notificationBody,
        icon: 'https://via.placeholder.com/192',
        url: window.location.origin
      });

      if (response.data.success) {
        addLog(`✅ Notification sent! (${response.data.sent}/${response.data.total} delivered)`);
      }
      
      fetchSubscriptionCount();
    } catch (error) {
      addLog(`❌ Failed to send notification: ${error.message}`, 'error');
    }
    
    setLoading(false);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>🔔 Web Push API Demo</h1>
        <p>React + Node.js Push Notifications</p>
      </header>

      <main className="App-main">
        {/* Status Cards */}
        <div className="status-grid">
          <div className="status-card">
            <div className="status-icon">📋</div>
            <div className="status-label">API Support</div>
            <div className={`status-value ${isSupported ? 'success' : 'error'}`}>
              {isSupported ? '✅ Supported' : '❌ Not Supported'}
            </div>
          </div>

          <div className="status-card">
            <div className="status-icon">🔐</div>
            <div className="status-label">Permission</div>
            <div className={`status-value ${
              notificationPermission === 'granted' ? 'success' : 
              notificationPermission === 'denied' ? 'error' : 'warning'
            }`}>
              {notificationPermission === 'granted' ? '✅ Granted' : 
               notificationPermission === 'denied' ? '❌ Denied' : 
               '⚠️ Not Requested'}
            </div>
          </div>

          <div className="status-card">
            <div className="status-icon">🔔</div>
            <div className="status-label">Subscription</div>
            <div className={`status-value ${isSubscribed ? 'success' : 'warning'}`}>
              {isSubscribed ? '✅ Active' : '⚠️ Inactive'}
            </div>
          </div>

          <div className="status-card">
            <div className="status-icon">👥</div>
            <div className="status-label">Active Subscribers</div>
            <div className="status-value success">
              {subscriptionCount}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="actions-section">
          <h2>📱 Subscription Management</h2>
          <div className="button-group">
            {!isSubscribed ? (
              <button 
                onClick={handleSubscribe} 
                disabled={loading || notificationPermission === 'denied'}
                className="btn btn-primary"
              >
                {loading ? '⏳ Processing...' : '🔔 Subscribe to Notifications'}
              </button>
            ) : (
              <button 
                onClick={handleUnsubscribe} 
                disabled={loading}
                className="btn btn-secondary"
              >
                {loading ? '⏳ Processing...' : '🔕 Unsubscribe'}
              </button>
            )}
          </div>
        </div>

        {/* Test Notification Section */}
        {isSubscribed && (
          <div className="test-section">
            <h2>📨 Send Test Notification</h2>
            <div className="form-group">
              <input
                type="text"
                placeholder="Notification Title"
                value={notificationTitle}
                onChange={(e) => setNotificationTitle(e.target.value)}
                className="form-input"
              />
              <input
                type="text"
                placeholder="Notification Body"
                value={notificationBody}
                onChange={(e) => setNotificationBody(e.target.value)}
                className="form-input"
              />
              <button 
                onClick={handleSendNotification} 
                disabled={loading}
                className="btn btn-success"
              >
                {loading ? '⏳ Sending...' : '📲 Send Push Notification'}
              </button>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="instructions-section">
          <h2>📖 How to Test</h2>
          <ol>
            <li><strong>Subscribe:</strong> Click the "Subscribe" button and allow notifications</li>
            <li><strong>Send:</strong> Fill in title/body and click "Send Push Notification"</li>
            <li><strong>Receive:</strong> A notification should appear (even if tab is in background)</li>
            <li><strong>Click:</strong> Click the notification to return to this app</li>
            <li><strong>Test background:</strong> Minimize browser and send another notification</li>
          </ol>
          <p className="note">
            ⚠️ <strong>Note:</strong> Web Push only works on <strong>localhost (HTTPS)</strong> or 
            <strong> HTTPS</strong> domains. HTTP is not allowed.
          </p>
        </div>

        {/* Activity Log */}
        <div className="logs-section">
          <h2>📋 Activity Log</h2>
          <div className="log-container">
            {logs.map((log, index) => (
              <div key={index} className="log-entry">{log}</div>
            ))}
            {logs.length === 0 && (
              <div className="log-entry empty">No activity yet...</div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;