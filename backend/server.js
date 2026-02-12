// backend/server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const webpush = require('web-push');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// VAPID keys file path
const VAPID_KEYS_PATH = path.join(__dirname, 'vapid-keys.json');

// Generate or load VAPID keys
let vapidKeys;
if (fs.existsSync(VAPID_KEYS_PATH)) {
  // Load existing keys
  vapidKeys = JSON.parse(fs.readFileSync(VAPID_KEYS_PATH, 'utf8'));
  console.log('✅ Loaded existing VAPID keys');
} else {
  // Generate new keys
  vapidKeys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_KEYS_PATH, JSON.stringify(vapidKeys, null, 2));
  console.log('🔑 Generated new VAPID keys');
}

// Set VAPID details
webpush.setVapidDetails(
  'mailto:richardabimbola121@gmail.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

// In-memory storage for subscriptions (use a DB in production)
const subscriptions = [];

// ============== API ENDPOINTS ==============

// 1. Get VAPID public key (for frontend)
app.get('/api/vapid-public-key', (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

// 2. Subscribe - store user's push subscription
app.post('/api/subscribe', (req, res) => {
  const subscription = req.body;
  
  // Check if already subscribed
  const existingSub = subscriptions.find(sub => 
    sub.endpoint === subscription.endpoint
  );
  
  if (!existingSub) {
    subscriptions.push(subscription);
    console.log(`📝 New subscription stored. Total: ${subscriptions.length}`);
  }
  
  res.status(201).json({ 
    success: true, 
    message: 'Subscription stored successfully' 
  });
});

// 3. Unsubscribe - remove subscription
app.post('/api/unsubscribe', (req, res) => {
  const { endpoint } = req.body;
  
  const index = subscriptions.findIndex(sub => sub.endpoint === endpoint);
  if (index !== -1) {
    subscriptions.splice(index, 1);
    console.log(`🗑️ Subscription removed. Remaining: ${subscriptions.length}`);
  }
  
  res.json({ success: true });
});

// 4. Send notification to all subscribers
app.post('/api/send-notification', async (req, res) => {
  const { title, body, icon, url } = req.body;
  
  const payload = JSON.stringify({
    title: title || 'Web Push Notification',
    body: body || 'Hello from the server!',
    icon: icon || 'https://via.placeholder.com/192',
    url: url || 'https://localhost:3000',
    timestamp: Date.now()
  });

  const notificationPromises = subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(subscription, payload);
      return { success: true, endpoint: subscription.endpoint };
    } catch (error) {
      console.error('❌ Failed to send:', subscription.endpoint);
      
      // Remove invalid subscriptions
      if (error.statusCode === 410) { // Gone - subscription expired
        const index = subscriptions.indexOf(subscription);
        if (index > -1) subscriptions.splice(index, 1);
      }
      
      return { success: false, endpoint: subscription.endpoint, error };
    }
  });

  const results = await Promise.all(notificationPromises);
  const successCount = results.filter(r => r.success).length;
  
  console.log(`📨 Sent notifications: ${successCount}/${subscriptions.length} successful`);
  
  res.json({
    success: true,
    sent: successCount,
    total: subscriptions.length
  });
});

// 5. Get all subscriptions (for debugging)
app.get('/api/subscriptions', (req, res) => {
  res.json({
    count: subscriptions.length,
    subscriptions: subscriptions.map(sub => ({
      endpoint: sub.endpoint,
      expirationTime: sub.expirationTime
    }))
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
🚀 Server running at http://localhost:${PORT}
🔑 VAPID Public Key: ${vapidKeys.publicKey.substring(0, 20)}...
📝 Save this public key for your frontend!
  `);
});