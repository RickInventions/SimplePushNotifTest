// frontend/src/services/pushNotificationService.js
import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

class PushNotificationService {
  constructor() {
    this.vapidPublicKey = null;
    this.swRegistration = null;
    this.isSubscribed = false;
  }

  // Initialize the service - call this once when app starts
  async initialize() {
    try {
      // 1. Check if service workers are supported
      if (!('serviceWorker' in navigator)) {
        throw new Error('Service Worker not supported');
      }

      // 2. Check if Push Manager is supported
      if (!('PushManager' in window)) {
        throw new Error('Push API not supported');
      }

      // 3. Check if Notification API is supported
      if (!('Notification' in window)) {
        throw new Error('Notification API not supported');
      }

      // 4. Register service worker
      this.swRegistration = await navigator.serviceWorker.register('/sw.js');
      console.log('✅ Service Worker registered');

      // 5. Fetch VAPID public key from server
      const response = await axios.get(`${API_URL}/vapid-public-key`);
      this.vapidPublicKey = response.data.publicKey;
      console.log('✅ VAPID public key received');

      // 6. Check current subscription status
      await this.updateSubscriptionStatus();

      return true;
    } catch (error) {
      console.error('❌ Initialization failed:', error);
      return false;
    }
  }

  // Convert base64 string to Uint8Array (required by Web Push API)
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  // Request notification permission and subscribe
  async subscribeToNotifications() {
    try {
      // 1. Request permission
      const permission = await Notification.requestPermission();
      
      if (permission !== 'granted') {
        throw new Error('Notification permission denied');
      }

      // 2. Get subscription from service worker
      let subscription = await this.swRegistration.pushManager.getSubscription();
      
      if (!subscription) {
        // 3. Create new subscription
        const applicationServerKey = this.urlBase64ToUint8Array(this.vapidPublicKey);
        
        subscription = await this.swRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey
        });
        
        console.log('✅ New push subscription created');
      }

      // 4. Send subscription to server
      await axios.post(`${API_URL}/subscribe`, subscription);
      
      this.isSubscribed = true;
      console.log('✅ Subscription saved on server');
      
      return {
        success: true,
        subscription
      };
    } catch (error) {
      console.error('❌ Subscription failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Unsubscribe from push notifications
  async unsubscribeFromNotifications() {
    try {
      const subscription = await this.swRegistration.pushManager.getSubscription();
      
      if (subscription) {
        // 1. Unsubscribe from push manager
        await subscription.unsubscribe();
        
        // 2. Notify server
        await axios.post(`${API_URL}/unsubscribe`, {
          endpoint: subscription.endpoint
        });
        
        this.isSubscribed = false;
        console.log('✅ Unsubscribed successfully');
        
        return { success: true };
      }
      
      return { success: false, error: 'No subscription found' };
    } catch (error) {
      console.error('❌ Unsubscribe failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Update current subscription status
  async updateSubscriptionStatus() {
    if (!this.swRegistration) return false;
    
    const subscription = await this.swRegistration.pushManager.getSubscription();
    this.isSubscribed = !!subscription;
    return this.isSubscribed;
  }

  // Get current subscription
  async getCurrentSubscription() {
    if (!this.swRegistration) return null;
    return await this.swRegistration.pushManager.getSubscription();
  }

  // Check if push notifications are supported
  static isSupported() {
    return 'serviceWorker' in navigator && 
           'PushManager' in window && 
           'Notification' in window;
  }
}

export default new PushNotificationService();