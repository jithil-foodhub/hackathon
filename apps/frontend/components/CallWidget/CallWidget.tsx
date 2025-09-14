"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Pause, Play, AlertCircle } from 'lucide-react';

// Import Twilio SDK directly
let TwilioDevice: any = null;

// Dynamic import of Twilio SDK
const loadTwilioSDK = async () => {
  if (typeof window !== 'undefined' && !TwilioDevice) {
    try {
      const { Device } = await import('@twilio/voice-sdk');
      TwilioDevice = Device;
      console.log('✅ Twilio Voice SDK loaded from npm');
      return Device;
    } catch (error) {
      console.error('❌ Failed to import Twilio SDK:', error);
      throw error;
    }
  }
  return TwilioDevice;
};

// Types
export type CallState = 'idle' | 'connecting' | 'ringing' | 'connected';

export interface CallError {
  type: 'sdk_load_failed' | 'initialization_failed' | 'call_failed' | 'device_error' | 'mic_permission_denied' | 'trial_restriction';
  message: string;
}

interface CallWidgetProps {
  clientId: string;
  clientPhoneNumber: string;
  featureEnabled?: boolean;
  className?: string;
  onCallStateChange?: (state: string) => void;
}

export function CallWidget({ 
  clientId, 
  clientPhoneNumber, 
  featureEnabled = true, 
  className = "",
  onCallStateChange
}: CallWidgetProps) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [error, setError] = useState<CallError | null>(null);
  const [isDeviceReady, setIsDeviceReady] = useState(false);
  
  // Refs for Twilio Voice SDK
  const deviceRef = useRef<any>(null);
  const callRef = useRef<any>(null);

  // Notify parent component of state changes
  useEffect(() => {
    onCallStateChange?.(callState);
  }, [callState, onCallStateChange]);

  // Initialize Twilio Voice SDK
  useEffect(() => {
    const setupDevice = async (Device: any) => {
      try {
        console.log('🔄 Setting up Twilio device...');
        
        // Get access token from backend
        const response = await fetch('/api/twilio/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            identity: `agent-${clientId}-${Date.now()}`
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to get access token: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        if (!data.token) {
          throw new Error('No token received from server');
        }

        console.log('✅ Access token received, initializing device...');
        
        // Initialize Twilio Device
        const device = new Device(data.token, {
          logLevel: 'error', // Reduce logging
          edge: 'dublin',    // Try different edge
          allowIncomingWhileBusy: false,
          closeProtection: false,
        });

        // Device event listeners
        device.on('ready', () => {
          console.log('✅ Twilio Device ready');
          setIsDeviceReady(true);
          setError(null);
        });

        device.on('error', (error: any) => {
          console.error('❌ Twilio Device error:', error);
          setError({
            type: 'device_error',
            message: error.message || 'Device error occurred'
          });
          setIsDeviceReady(false);
        });

        device.on('registered', () => {
          console.log('✅ Twilio Device registered');
          setIsDeviceReady(true);
          setError(null);
        });

        device.on('unregistered', () => {
          console.log('📴 Device unregistered');
          setIsDeviceReady(false);
        });

        device.on('incoming', (call: any) => {
          console.log('📞 Incoming call');
          callRef.current = call;
          setCallState('ringing');
          
          call.accept();
          setCallState('connected');
        });

        device.on('disconnect', () => {
          console.log('📴 Device disconnected');
          setIsDeviceReady(false);
        });

        deviceRef.current = device;

        // Register with timeout handling
        console.log('🔄 Registering device...');
        try {
          const registrationPromise = device.register();
          const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('Registration timeout')), 8000);
          });
          
          await Promise.race([registrationPromise, timeoutPromise]);
          console.log('✅ Device registration successful');
        } catch (timeoutError) {
          console.warn('⚠️ Registration timed out, but device might still work');
          // Set device as ready anyway - it might still work
          setIsDeviceReady(true);
          setError(null);
        }
        
      } catch (error) {
        console.error('❌ Failed to setup device:', error);
        setError({
          type: 'initialization_failed',
          message: error instanceof Error ? error.message : 'Failed to setup calling device'
        });
      }
    };

    const initializeTwilio = async () => {
      try {
        console.log('🔄 Loading Twilio Voice SDK from npm...');
        
        const Device = await loadTwilioSDK();
        console.log('✅ Twilio Voice SDK loaded successfully');
        await setupDevice(Device);
      } catch (error) {
        console.error('❌ SDK loading failed:', error);
        setError({
          type: 'sdk_load_failed',
          message: error instanceof Error ? error.message : 'Failed to load Twilio Voice SDK'
        });
      }
    };

    if (featureEnabled) {
      initializeTwilio();
    }

    // Cleanup
    return () => {
      if (deviceRef.current) {
        deviceRef.current.destroy();
      }
    };
  }, [clientId, featureEnabled]);

  // Real call handlers with Twilio integration
  const handleCall = async () => {
    try {
      if (!deviceRef.current || !isDeviceReady) {
        throw new Error('Device not ready');
      }

      setError(null);
      setCallState('connecting');
      
      console.log(`📞 Initiating call to ${clientPhoneNumber} for client ${clientId}`);
      
      // Make outbound call through Twilio
      const call = await deviceRef.current.connect({
        params: {
          To: clientPhoneNumber,
          clientId: clientId,
        }
      });

      callRef.current = call;

      // Call event listeners
      call.on('accept', () => {
        console.log('✅ Call accepted');
        setCallState('connected');
      });

      call.on('disconnect', () => {
        console.log('📴 Call disconnected');
        setCallState('idle');
        setIsMuted(false);
        setIsOnHold(false);
        callRef.current = null;
      });

      call.on('error', (error: any) => {
        console.error('❌ Call error:', error);
        setError({
          type: 'call_failed',
          message: error.message || 'Call failed'
        });
        setCallState('idle');
        callRef.current = null;
      });

      call.on('ringing', () => {
        console.log('📞 Call ringing');
        setCallState('ringing');
      });

    } catch (error) {
      console.error('❌ Call failed:', error);
      setError({
        type: 'call_failed',
        message: error instanceof Error ? error.message : 'Call failed'
      });
      setCallState('idle');
    }
  };

  const handleHangup = () => {
    if (callRef.current) {
      callRef.current.disconnect();
    }
    setCallState('idle');
    setIsMuted(false);
    setIsOnHold(false);
    setError(null);
    callRef.current = null;
    console.log('📴 Call ended');
  };

  const handleMute = () => {
    if (callRef.current) {
      if (isMuted) {
        callRef.current.mute(false);
      } else {
        callRef.current.mute(true);
      }
    }
    setIsMuted(!isMuted);
    console.log(`🔇 Mute ${!isMuted ? 'enabled' : 'disabled'}`);
  };

  const handleHold = () => {
    // Note: Hold functionality depends on your backend implementation
    // This is a UI state for now
    setIsOnHold(!isOnHold);
    console.log(`⏸️ Hold ${!isOnHold ? 'enabled' : 'disabled'}`);
  };

  const isCallActive = callState === 'connected';
  const isCallInProgress = callState !== 'idle';

  if (!featureEnabled) {
    return null;
  }

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {/* Call/Hangup Button */}
      {!isCallInProgress ? (
        <button
          onClick={handleCall}
          disabled={!isDeviceReady}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors shadow-sm font-medium ${
            isDeviceReady 
              ? 'bg-green-600 hover:bg-green-700 text-white' 
              : 'bg-gray-400 text-gray-200 cursor-not-allowed'
          }`}
          title={isDeviceReady ? `Call ${clientPhoneNumber}` : 'Initializing calling service...'}
        >
          <Phone className="w-4 h-4" />
          <span className="text-sm">
            {isDeviceReady ? 'Call' : 'Initializing...'}
          </span>
        </button>
      ) : (
        <button
          onClick={handleHangup}
          className="flex items-center space-x-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors shadow-sm font-medium"
          title="Hang up call"
        >
          <PhoneOff className="w-4 h-4" />
          <span className="text-sm">Hang up</span>
        </button>
      )}

      {/* Call Controls - Only show when call is active */}
      {isCallActive && (
        <>
          {/* Mute Button */}
          <button
            onClick={handleMute}
            className={`flex items-center space-x-1 px-3 py-2 rounded-lg transition-colors shadow-sm font-medium ${
              isMuted
                ? 'bg-red-100 text-red-700 hover:bg-red-200'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
            <span className="text-sm">
              {isMuted ? 'Unmute' : 'Mute'}
            </span>
          </button>

          {/* Hold Button */}
          <button
            onClick={handleHold}
            className={`flex items-center space-x-1 px-3 py-2 rounded-lg transition-colors shadow-sm font-medium ${
              isOnHold
                ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            title={isOnHold ? 'Resume' : 'Hold'}
          >
            {isOnHold ? (
              <Play className="w-4 h-4" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
            <span className="text-sm">
              {isOnHold ? 'Resume' : 'Hold'}
            </span>
          </button>
        </>
      )}

      {/* Call Status Indicator */}
      {isCallInProgress && (
        <div className="flex items-center space-x-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg">
          <div className={`w-2 h-2 rounded-full ${
            callState === 'connecting' ? 'bg-yellow-500 animate-pulse' :
            callState === 'ringing' ? 'bg-orange-500 animate-bounce' :
            'bg-green-500'
          }`} />
          <span className="text-sm font-medium capitalize">{callState}</span>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="flex items-center space-x-2 px-3 py-2 bg-red-50 text-red-700 rounded-lg">
          <AlertCircle className="w-4 h-4" />
          <span className="text-sm">{error.message}</span>
          <button
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 ml-2"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

export default CallWidget;
