'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Brain, Target, RefreshCw, Zap, MessageSquare, Clock, CheckCircle, Phone, User, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { WebSocketClient, WebSocketMessage } from '../hooks/useWebSocket';

interface AISuggestion {
  text: string;
  offer_id: string;
  type: string;
  confidence: number;
  deliver_as: 'say' | 'internal_note' | 'immediate_response';
  reasoning?: string;
  customer_mood?: string;
  tone_analysis?: string;
  knowledge_level?: string;
}

interface CallAssistantProps {
  callSid?: string;
  clientId?: string;
  phoneNumber?: string;
  isCallActive?: boolean;
  className?: string;
}

export const LiveCallAssistant: React.FC<CallAssistantProps> = ({
  callSid,
  clientId,
  phoneNumber,
  isCallActive = false,
  className = ''
}) => {
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [transcript, setTranscript] = useState<string>('');
  const [lastSpeaker, setLastSpeaker] = useState<string>('');
  const [customerMood, setCustomerMood] = useState<string>('neutral');
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [isReceivingTranscript, setIsReceivingTranscript] = useState(false);
  const [callDuration, setCallDuration] = useState<number>(0);
  const wsRef = useRef<WebSocketClient | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize WebSocket for call assistance
    console.log('🤖 Initializing Live Call Assistant WebSocket...');
    const wsClient = new WebSocketClient();
    wsRef.current = wsClient;

    wsClient.onConnect = () => {
      console.log('🔌 Call Assistant WebSocket connected');
      setConnectionStatus('connected');
    };

    wsClient.onDisconnect = () => {
      console.log('🔌 Call Assistant WebSocket disconnected');
      setConnectionStatus('disconnected');
    };

    wsClient.onMessage = (message: WebSocketMessage) => {
      console.log('📨 Call Assistant received:', message.type, message);
      
      // Handle live transcript updates
      if (message.type === 'live_transcript_chunk') {
        const { speaker, transcript: newText, fullTranscript, confidence } = message;
        
        setLastSpeaker(speaker || '');
        setTranscript(fullTranscript || newText || '');
        setIsReceivingTranscript(true);
        
        // Auto-scroll to bottom
        setTimeout(() => {
          transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
        
        console.log(`🎤 ${speaker}: "${newText}" (${confidence})`);
        
        // Clear receiving indicator after 2 seconds
        setTimeout(() => setIsReceivingTranscript(false), 2000);
      }
      
      // Handle AI suggestions for agent assistance
      else if (message.type === 'instant_suggestions' && message.suggestions) {
        const newSuggestions = message.suggestions.filter((s: AISuggestion) => 
          s.deliver_as === 'immediate_response' || s.deliver_as === 'say'
        );
        
        setSuggestions(newSuggestions.slice(0, 3)); // Show top 3 suggestions
        
        // Update customer mood if available
        if (message.moodAnalysis?.mood) {
          setCustomerMood(message.moodAnalysis.mood);
        }
        
        console.log('🤖 Agent assistance suggestions updated:', newSuggestions.length);
      }
      
      // Handle call duration updates
      if (message.metadata?.callInfo?.duration) {
        setCallDuration(message.metadata.callInfo.duration);
      }
    };

    return () => {
      wsRef.current?.disconnect();
    };
  }, [callSid, clientId]);

  const handleUseSuggestion = (suggestion: AISuggestion) => {
    console.log('✅ Agent using suggestion:', suggestion.text);
    
    // Remove used suggestion
    setSuggestions(prev => prev.filter(s => s.offer_id !== suggestion.offer_id));
    
    // You can add logic here to:
    // 1. Copy to clipboard
    // 2. Send to TTS
    // 3. Log usage analytics
    // 4. Show in a "used suggestions" history
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getMoodColor = (mood: string) => {
    switch (mood) {
      case 'positive': return 'text-green-600 bg-green-50';
      case 'negative': return 'text-red-600 bg-red-50';
      default: return 'text-blue-600 bg-blue-50';
    }
  };

  const getSuggestionTypeIcon = (type: string) => {
    switch (type) {
      case 'cue': return '💡';
      case 'detailed_message': return '📝';
      case 'agent_response': return '🗣️';
      case 'product_recommendation': return '🛍️';
      case 'pricing_inquiry': return '💰';
      default: return '🎯';
    }
  };

  if (!isCallActive) {
    return (
      <div className={`bg-slate-50 rounded-lg p-6 text-center ${className}`}>
        <Phone className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <h3 className="text-sm font-medium text-slate-600">Live Call Assistant</h3>
        <p className="text-xs text-slate-500">Start a call to see real-time AI assistance</p>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-lg border ${className}`}>
      {/* Header with call info */}
      <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 rounded-full">
              <Brain className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">AI Call Assistant</h3>
              <div className="flex items-center space-x-2 text-sm text-slate-600">
                <Phone className="w-4 h-4" />
                <span>{phoneNumber}</span>
                <span>•</span>
                <span>{formatDuration(callDuration)}</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* Customer Mood Indicator */}
            <div className={`px-2 py-1 rounded-full text-xs font-medium ${getMoodColor(customerMood)}`}>
              😊 {customerMood}
            </div>
            
            {/* Connection Status */}
            <div className={`w-2 h-2 rounded-full ${
              connectionStatus === 'connected' ? 'bg-green-400 animate-pulse' :
              connectionStatus === 'connecting' ? 'bg-yellow-400 animate-pulse' :
              'bg-red-400'
            }`}></div>
          </div>
        </div>
      </div>

      {/* Live Transcript */}
      <div className="p-4 border-b bg-slate-50 max-h-40 overflow-y-auto">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-medium text-slate-700">Live Transcript</h4>
          {isReceivingTranscript && (
            <div className="flex items-center space-x-1 text-xs text-green-600">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span>Listening...</span>
            </div>
          )}
        </div>
        
        <div className="text-sm text-slate-600 leading-relaxed">
          {transcript ? (
            <div>
              {transcript.split(/\[(Customer|Agent)\]:/).map((part, index) => {
                if (index === 0 && part.trim() === '') return null;
                
                const isRole = part === 'Customer' || part === 'Agent';
                const isCustomer = part === 'Customer';
                const isAgent = part === 'Agent';
                
                if (isRole) {
                  return (
                    <span key={index} className={`font-medium ${
                      isCustomer ? 'text-blue-600' : 'text-purple-600'
                    }`}>
                      {isCustomer ? '👤 Customer' : '🎧 Agent'}:
                    </span>
                  );
                }
                
                return (
                  <span key={index} className="ml-2">
                    {part.trim()}
                    <br />
                  </span>
                );
              })}
              <div ref={transcriptEndRef} />
            </div>
          ) : (
            <div className="text-slate-400 italic">Waiting for conversation...</div>
          )}
        </div>
      </div>

      {/* AI Suggestions */}
      <div className="p-4">
        <h4 className="text-sm font-medium text-slate-700 mb-3">
          {suggestions.length > 0 ? 'AI Suggestions' : 'Listening for opportunities...'}
        </h4>
        
        {suggestions.length === 0 ? (
          <div className="text-center py-6">
            <Zap className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500">
              AI suggestions will appear when the customer speaks
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((suggestion, index) => (
              <div
                key={`${suggestion.offer_id}-${index}`}
                className="p-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200 hover:border-purple-300 transition-all"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg">{getSuggestionTypeIcon(suggestion.type)}</span>
                    <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                      {suggestion.type.replace('_', ' ')}
                    </span>
                  </div>
                  
                  <button
                    onClick={() => handleUseSuggestion(suggestion)}
                    className="flex items-center px-3 py-1 bg-green-100 hover:bg-green-200 text-green-700 text-xs font-medium rounded-full transition-colors"
                  >
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Use
                  </button>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed mb-2">
                  {suggestion.text}
                </p>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-3 text-slate-500">
                    {suggestion.tone_analysis && (
                      <span>🎭 {suggestion.tone_analysis}</span>
                    )}
                    {suggestion.customer_mood && (
                      <span>😊 {suggestion.customer_mood}</span>
                    )}
                  </div>
                  <span className="text-slate-400 font-medium">
                    {Math.round(suggestion.confidence * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveCallAssistant;
