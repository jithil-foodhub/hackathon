import { Request, Response } from 'express';
import twilio from 'twilio';

/**
 * Enhanced TwiML endpoint for outbound calls with transcription support
 */
export async function handleSimpleOutboundCall(req: Request, res: Response) {
  try {
    console.log('📞 Enhanced outbound call webhook triggered');
    console.log('Request body:', req.body);

    const { To, From, CallSid, Direction } = req.body;
    const ngrokUrl = process.env.NGROK_URL || 'https://6e77ff159eb8.ngrok-free.app';
    
    // Create TwiML response for outbound calls with transcription
    const twiml = new twilio.twiml.VoiceResponse();
    
    // ✅ START REAL-TIME TRANSCRIPTION AND MEDIA STREAMING FOR OUTBOUND CALLS
    const start = twiml.start();
    
    // Real-time transcription
    start.transcription({
      track: 'both_tracks',
      statusCallbackUrl: `${ngrokUrl}/webhook/twilio/transcription`
    });
    
    // Add Media Stream for real-time audio processing
    start.stream({
      url: `wss://${ngrokUrl.replace('https://', '')}/twilio-media-stream`,
      track: 'both_tracks'
    });
    
    if (!To) {
      console.log('❌ No destination number, hanging up');
      twiml.say('No destination number provided. Goodbye.');
      twiml.hangup();
    } else {
      console.log(`📱 Making outbound call with transcription to: ${To}`);
      console.log(`🎤 Transcription webhook: ${ngrokUrl}/webhook/twilio/transcription`);
      
      // For outbound calls, we dial the number directly
      const dial = twiml.dial({
        callerId: process.env.TWILIO_PHONE_NUMBER || From,
        timeout: 30,
        record: 'record-from-answer-dual',
        recordingStatusCallback: `${ngrokUrl}/api/twilio/recording-status`
      });
      
      // Dial the target number with enhanced status callbacks
      dial.number({
        statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
        statusCallback: `${ngrokUrl}/api/twilio/status-callback`
      }, To);
      
      // If dial fails, provide fallback
      twiml.say('The call could not be completed as dialed. Please check the number and try again.');
    }

    res.type('text/xml');
    res.send(twiml.toString());

    console.log('✅ Enhanced TwiML response with transcription sent:');
    console.log(twiml.toString());

  } catch (error) {
    console.error('❌ Error in enhanced outbound call webhook:', error);
    
    // Return error TwiML with transcription
    const errorTwiml = new twilio.twiml.VoiceResponse();
    const ngrokUrl = process.env.NGROK_URL || 'https://6e77ff159eb8.ngrok-free.app';
    
    // Still start transcription even for error cases
    const start = errorTwiml.start();
    start.transcription({
      track: 'both_tracks', 
      statusCallbackUrl: `${ngrokUrl}/webhook/twilio/transcription`
    });
    
    errorTwiml.say('Sorry, there was an application error. Please try again later. Goodbye.');
    errorTwiml.hangup();
    
    res.type('text/xml');
    res.send(errorTwiml.toString());
  }
}

/**
 * Enhanced status callback handler for call progress with transcription support
 */
export async function handleCallStatusCallback(req: Request, res: Response) {
  try {
    console.log('📊 Enhanced call status callback:', req.body);
    
    const { CallSid, CallStatus, Direction, To, From, Duration } = req.body;
    
    console.log(`📞 Call ${CallSid}: ${CallStatus} (${Direction}) ${From} -> ${To}`);
    
    // Enhanced logging for outbound calls
    if (Direction === 'outbound-api') {
      console.log(`📱 Outbound call status: ${CallStatus}`);
      
      switch (CallStatus) {
        case 'initiated':
          console.log(`🚀 Outbound call initiated to ${To}`);
          break;
        case 'ringing':
          console.log(`📞 Customer phone ${To} is ringing...`);
          break;
        case 'in-progress':
          console.log(`✅ Customer ${To} answered the call!`);
          console.log(`🎤 Transcription should be active now`);
          break;
        case 'completed':
          console.log(`✅ Outbound call to ${To} completed`);
          console.log(`⏱️ Duration: ${Duration} seconds`);
          console.log(`🎤 Transcription processing should begin now`);
          break;
        case 'busy':
          console.log(`📵 Customer ${To} is busy`);
          break;
        case 'no-answer':
          console.log(`📵 Customer ${To} did not answer`);
          break;
        case 'failed':
          console.log(`❌ Outbound call to ${To} failed`);
          break;
      }
    }
    
    // TODO: Add database logging or WebSocket notifications here
    // This is where you would save call progress to your database
    // and notify the frontend via WebSocket
    
    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Error handling enhanced status callback:', error);
    res.status(500).send('Error');
  }
}

/**
 * Recording status callback handler
 */
export async function handleRecordingStatusCallback(req: Request, res: Response) {
  try {
    console.log('🎙️ Recording status callback:', req.body);
    
    const { RecordingSid, RecordingUrl, CallSid, RecordingStatus } = req.body;
    
    console.log(`🎙️ Recording ${RecordingSid}: ${RecordingStatus} for call ${CallSid}`);
    if (RecordingUrl) {
      console.log(`🔗 Recording URL: ${RecordingUrl}`);
    }
    
    // You can save recording information to database here
    
    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Error handling recording callback:', error);
    res.status(500).send('Error');
  }
}
