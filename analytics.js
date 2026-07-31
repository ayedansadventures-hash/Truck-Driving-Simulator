// Simple, privacy-conscious analytics for Ayedan Games
(function() {
  const STORAGE_KEY = 'ayedan_analytics_events';
  
  function getEvents() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch(e) {
      return [];
    }
  }
  
  function saveEvent(event) {
    const events = getEvents();
    events.push(event);
    // Limit to last 500 events to prevent localstorage bloat
    if (events.length > 500) events.shift();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch(e) {}
    
    // Log to console for debugging/review
    console.log(`📊 [Analytics Event]: ${event.type}`, event.data);
  }
  
  // Track Page View
  saveEvent({
    type: 'pageview',
    timestamp: new Date().toISOString(),
    data: {
      path: window.location.pathname,
      referrer: document.referrer || 'direct'
    }
  });
  
  // Global helper to track custom events
  window.trackGameEvent = function(eventName, eventData = {}) {
    saveEvent({
      type: eventName,
      timestamp: new Date().toISOString(),
      data: eventData
    });
  };
  
  // Expose analytics events log to console for debugging
  window.getAnalyticsLog = function() {
    return getEvents();
  };
  
  console.log('📊 Privacy-conscious analytics.js loaded. Run getAnalyticsLog() to view event log.');
})();
