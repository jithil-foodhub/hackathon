// Utility to load Twilio SDK with fallback URLs
export const loadTwilioSDK = async (): Promise<void> => {
  // Check if already loaded
  if (window.Twilio && window.Twilio.Device) {
    console.log('✅ Twilio SDK already loaded');
    return;
  }

  const sdkUrls = [
    // Latest stable versions
    'https://sdk.twilio.com/js/voice/releases/2.11.1/twilio.min.js',
    'https://sdk.twilio.com/js/voice/releases/2.10.0/twilio.min.js',
    'https://sdk.twilio.com/js/voice/releases/2.9.0/twilio.min.js',
    // Alternative CDN
    'https://media.twiliocdn.com/sdk/js/voice/releases/2.11.1/twilio.min.js',
    'https://media.twiliocdn.com/sdk/js/voice/releases/2.10.0/twilio.min.js',
    // jsDelivr CDN as backup
    'https://cdn.jsdelivr.net/npm/@twilio/voice-sdk@2.11.1/dist/twilio.min.js',
    'https://cdn.jsdelivr.net/npm/@twilio/voice-sdk@2.10.0/dist/twilio.min.js',
    // unpkg CDN as another backup
    'https://unpkg.com/@twilio/voice-sdk@2.11.1/dist/twilio.min.js',
    'https://unpkg.com/@twilio/voice-sdk@2.10.0/dist/twilio.min.js'
  ];

  let lastError: Error | null = null;

  for (const url of sdkUrls) {
    try {
      console.log(`🔄 Attempting to load Twilio SDK from: ${url}`);
      await loadScript(url);
      
      // Wait a bit for the SDK to initialize
      await new Promise(resolve => setTimeout(resolve, 100));
      
      if (window.Twilio && window.Twilio.Device) {
        console.log(`✅ Twilio SDK successfully loaded from: ${url}`);
        return;
      } else {
        console.warn(`⚠️ Script loaded but Twilio object not available from: ${url}`);
      }
    } catch (error) {
      lastError = error as Error;
      console.warn(`❌ Failed to load from ${url}:`, error);
      
      // Remove failed script tag
      const failedScript = document.querySelector(`script[src="${url}"]`);
      if (failedScript) {
        failedScript.remove();
      }
      
      continue;
    }
  }
  
  throw new Error(`Failed to load Twilio SDK from all sources. Last error: ${lastError?.message}`);
};

const loadScript = (src: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    // Check if script already exists and remove it first to ensure fresh load
    const existingScript = document.querySelector(`script[src="${src}"]`);
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = false; // Changed to false for immediate execution
    script.type = 'text/javascript';
    
    // Add crossorigin for CDN resources
    script.crossOrigin = 'anonymous';

    const cleanup = () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      clearTimeout(timeoutId);
    };

    const onLoad = () => {
      cleanup();
      console.log(`📦 Script loaded successfully: ${src}`);
      resolve();
    };

    const onError = (event: any) => {
      cleanup();
      // Remove the failed script
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      reject(new Error(`Failed to load script: ${src} - ${event.message || 'Unknown error'}`));
    };

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    // Timeout after 15 seconds (increased from 10)
    const timeoutId = setTimeout(() => {
      cleanup();
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
      reject(new Error(`Script loading timeout (15s): ${src}`));
    }, 15000);

    document.head.appendChild(script);
  });
};

// Type declarations for Twilio Voice SDK
declare global {
  interface Window {
    Twilio: {
      Device: new (token: string, options?: any) => any;
    };
  }
}

export default loadTwilioSDK;
