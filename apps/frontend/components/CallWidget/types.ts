export type CallState = 'idle' | 'connecting' | 'ringing' | 'connected';

export interface CallError {
  type: 'sdk_load_failed' | 'initialization_failed' | 'call_failed' | 'device_error' | 'mic_permission_denied' | 'trial_restriction';
  message: string;
}

export interface ConferenceParticipant {
  sid: string;
  label?: string;
  callSid: string;
  muted: boolean;
  hold: boolean;
  status: string;
  startTime?: Date;
  endTime?: Date;
}

export interface TwilioTokenResponse {
  token: string;
  identity: string;
  accountSid: string;
}

export interface CallCapabilityResponse {
  canCall: boolean;
  isVerified: boolean;
  hasCredits: boolean;
  message: string;
}
