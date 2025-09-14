'use client';

import React, { useState, useCallback } from 'react';
import CallWidget from '../../components/CallWidget/CallWidget';
import LiveCallAssistant from '../../components/LiveCallAssistant';
import { Phone, Users, Brain, Zap } from 'lucide-react';

export default function AgentCallAssistantPage() {
  const [callSid, setCallSid] = useState<string>('');
  const [isCallActive, setIsCallActive] = useState(false);
  const [currentClient, setCurrentClient] = useState({
    id: '68c59783f289bee724e0b586',
    phoneNumber: '+919677799775',
    name: 'Test Customer'
  });

  const handleCallStateChange = useCallback((state: string) => {
    console.log('📞 Call state changed:', state);
    
    setIsCallActive(state === 'connected' || state === 'ringing');
    
    // Generate a mock call SID for testing when call starts
    if (state === 'connecting' && !callSid) {
      const mockCallSid = `CA${Date.now()}${Math.random().toString(36).substr(2, 9)}`;
      setCallSid(mockCallSid);
      console.log('🆔 Generated Call SID:', mockCallSid);
    }
    
    // Clear call SID when call ends
    if (state === 'idle') {
      setCallSid('');
    }
  }, [callSid]);

  const switchClient = (phoneNumber: string, name: string) => {
    setCurrentClient({
      id: currentClient.id,
      phoneNumber,
      name
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="container mx-auto px-4 py-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <div className="p-3 bg-blue-100 rounded-xl">
              <Brain className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                AI-Powered Call Assistant
              </h1>
              <p className="text-slate-600">
                Make outbound calls with real-time AI assistance and live transcription
              </p>
            </div>
          </div>
          
          {/* Quick Client Switcher */}
          <div className="flex items-center space-x-4 p-4 bg-white rounded-xl shadow-sm border">
            <div className="flex items-center space-x-2">
              <Users className="w-5 h-5 text-slate-500" />
              <span className="text-sm font-medium text-slate-700">Quick Select:</span>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => switchClient('+919677799775', 'Customer A')}
                className={`px-3 py-1 text-xs rounded-full transition-colors ${
                  currentClient.phoneNumber === '+919677799775'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                +919677799775
              </button>
              <button
                onClick={() => switchClient('+917358573359', 'Customer B')}
                className={`px-3 py-1 text-xs rounded-full transition-colors ${
                  currentClient.phoneNumber === '+917358573359'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                +917358573359
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          
          {/* Left Column: Call Controls */}
          <div className="space-y-6">
            
            {/* Current Client Info */}
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Phone className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Current Client</h3>
                  <p className="text-sm text-slate-500">Ready to call</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Name:</span>
                  <span className="font-medium text-slate-900">{currentClient.name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Phone:</span>
                  <span className="font-mono text-slate-900">{currentClient.phoneNumber}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Client ID:</span>
                  <span className="font-mono text-xs text-slate-600">{currentClient.id}</span>
                </div>
              </div>
            </div>

            {/* Call Widget */}
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Phone className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Call Controls</h3>
                  <p className="text-sm text-slate-500">Outbound calling system</p>
                </div>
              </div>
              
              <CallWidget
                clientId={currentClient.id}
                clientPhoneNumber={currentClient.phoneNumber}
                featureEnabled={true}
                onCallStateChange={handleCallStateChange}
                className="justify-center"
              />
            </div>

            {/* Instructions */}
            <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-6 border border-blue-200">
              <div className="flex items-center space-x-3 mb-3">
                <Zap className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-blue-900">How it Works</h3>
              </div>
              <div className="space-y-2 text-sm text-blue-800">
                <div className="flex items-start space-x-2">
                  <span className="flex-shrink-0 w-5 h-5 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold text-blue-700 mt-0.5">1</span>
                  <span>Click <strong>"Call"</strong> to start an outbound call</span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="flex-shrink-0 w-5 h-5 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold text-blue-700 mt-0.5">2</span>
                  <span>AI listens to the conversation and provides <strong>real-time suggestions</strong></span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="flex-shrink-0 w-5 h-5 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold text-blue-700 mt-0.5">3</span>
                  <span>Use AI suggestions to respond to customer queries effectively</span>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: AI Assistant */}
          <div>
            <LiveCallAssistant
              callSid={callSid}
              clientId={currentClient.id}
              phoneNumber={currentClient.phoneNumber}
              isCallActive={isCallActive}
              className="h-full min-h-[600px]"
            />
          </div>

        </div>

        {/* Status Bar */}
        <div className="mt-8 p-4 bg-white rounded-xl shadow-sm border">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  isCallActive ? 'bg-green-400 animate-pulse' : 'bg-slate-300'
                }`}></div>
                <span className="text-sm font-medium text-slate-700">
                  {isCallActive ? 'Call Active' : 'Ready to Call'}
                </span>
              </div>
              
              {callSid && (
                <div className="text-xs text-slate-500">
                  Call ID: <span className="font-mono">{callSid}</span>
                </div>
              )}
            </div>
            
            <div className="text-xs text-slate-500">
              AI-Powered Outbound Calling System v2.0
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
