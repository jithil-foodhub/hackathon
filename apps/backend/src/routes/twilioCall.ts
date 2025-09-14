import { Request, Response } from 'express';
import twilio from 'twilio';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, "../../../.env") });

const { AccessToken } = twilio.jwt;
const VoiceGrant = AccessToken.VoiceGrant;

// Initialize Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

interface TokenRequest extends Request {
  body: {
    identity?: string;
  };
}

interface VoiceRequest extends Request {
  body: {
    To?: string;
    From?: string;
    CallSid?: string;
    clientId?: string;
  };
}

interface ConferenceRequest extends Request {
  params: {
    conferenceSid: string;
    participantSid: string;
  };
  body: {
    hold?: boolean;
    holdUrl?: string;
    mute?: boolean;
  };
}

interface CallRequest extends Request {
  params: {
    callSid: string;
  };
}

/**
 * Generate Twilio Access Token for WebRTC calls
 */
export async function generateTwilioToken(req: TokenRequest, res: Response) {
  try {
    console.log('🎫 Generating Twilio access token...');

    // Check if calling is enabled
    if (process.env.ENABLE_CALLS !== 'true') {
      return res.status(403).json({
        error: 'Calling feature is disabled',
        enabled: false
      });
    }

    // Validate required environment variables
    const requiredVars = [
      'TWILIO_ACCOUNT_SID',
      'TWILIO_API_KEY_SID', 
      'TWILIO_API_KEY_SECRET'
    ];

    for (const varName of requiredVars) {
      if (!process.env[varName]) {
        console.error(`❌ Missing required environment variable: ${varName}`);
        return res.status(500).json({
          error: 'Twilio configuration incomplete',
          missing: varName
        });
      }
    }

    // Generate unique identity for this session
    const identity = req.body.identity || `agent-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Create Access Token
    const token = new AccessToken(
      process.env.TWILIO_ACCOUNT_SID!,
      process.env.TWILIO_API_KEY_SID!,
      process.env.TWILIO_API_KEY_SECRET!,
      { identity }
    );

    // Create Voice Grant
    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: process.env.TWIML_APP_SID || 'APxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      incomingAllow: true
    });

    token.addGrant(voiceGrant);

    console.log(`✅ Token generated for identity: ${identity}`);
    console.log(`🔗 Using TwiML App SID: ${process.env.TWIML_APP_SID || 'NOT_CONFIGURED'}`);

    res.json({
      token: token.toJwt(),
      identity,
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      twimlAppSid: process.env.TWIML_APP_SID || 'NOT_CONFIGURED'
    });

  } catch (error) {
    console.error('❌ Error generating Twilio token:', error);
    res.status(500).json({
      error: 'Failed to generate access token',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * TwiML webhook for handling voice calls
 */
export async function handleVoiceCall(req: VoiceRequest, res: Response) {
  try {
    console.log('📞 Voice call webhook triggered');
    console.log('Request body:', req.body);

    const { To, From, clientId } = req.body;
    
    if (!To) {
      console.error('❌ No destination number provided');
      return res.status(400).send('Missing destination number');
    }

    // Create TwiML response
    const twiml = new twilio.twiml.VoiceResponse();
    
    // Generate unique conference name
    const conferenceName = `client-${clientId || 'unknown'}-${Date.now()}`;
    
    console.log(`🎭 Creating conference: ${conferenceName}`);
    console.log(`📱 Calling: ${To}`);

    // Create a dial with conference
    const dial = twiml.dial();
    
    // Add the conference
    dial.conference({
      startConferenceOnEnter: true,
      endConferenceOnExit: true,
      waitUrl: process.env.TWILIO_HOLD_MUSIC_URL || 'http://com.twilio.music.classical.s3.amazonaws.com/BusyStrings.wav',
      maxParticipants: 10
    }, conferenceName);

    // Also dial the target number and add to same conference
    setTimeout(async () => {
      try {
        console.log(`📞 Dialing target number: ${To}`);
        await twilioClient.calls.create({
          to: To,
          from: process.env.TWILIO_PHONE_NUMBER!,
          twiml: `
            <Response>
              <Dial>
                <Conference startConferenceOnEnter="true" endConferenceOnExit="true">${conferenceName}</Conference>
              </Dial>
            </Response>
          `
        });
        console.log(`✅ Target number ${To} dialed into conference ${conferenceName}`);
      } catch (dialError) {
        console.error('❌ Error dialing target number:', dialError);
      }
    }, 1000);

    res.type('text/xml');
    res.send(twiml.toString());

  } catch (error) {
    console.error('❌ Error in voice webhook:', error);
    
    // Return a simple error TwiML
    const errorTwiml = new twilio.twiml.VoiceResponse();
    errorTwiml.say('Sorry, there was an error processing your call.');
    
    res.type('text/xml');
    res.send(errorTwiml.toString());
  }
}

/**
 * Control conference participant (hold/mute)
 */
export async function controlConferenceParticipant(req: ConferenceRequest, res: Response) {
  try {
    console.log('🎛️ Conference participant control request');
    
    const { conferenceSid, participantSid } = req.params;
    const { hold, holdUrl, mute } = req.body;

    if (!conferenceSid || !participantSid) {
      return res.status(400).json({
        error: 'Conference SID and Participant SID are required'
      });
    }

    console.log(`🎭 Conference: ${conferenceSid}`);
    console.log(`👤 Participant: ${participantSid}`);
    console.log(`⏸️ Hold: ${hold}, 🔇 Mute: ${mute}`);

    const updateData: any = {};
    
    if (typeof hold === 'boolean') {
      updateData.hold = hold;
      if (hold && holdUrl) {
        updateData.holdUrl = holdUrl;
      }
    }
    
    if (typeof mute === 'boolean') {
      updateData.muted = mute;
    }

    // Update participant using Twilio API
    const participant = await twilioClient
      .conferences(conferenceSid)
      .participants(participantSid)
      .update(updateData);

    console.log(`✅ Participant updated successfully`);

    res.json({
      success: true,
      participant: {
        sid: participant.sid,
        hold: participant.hold,
        muted: participant.muted,
        status: participant.status
      }
    });

  } catch (error) {
    console.error('❌ Error controlling conference participant:', error);
    res.status(500).json({
      error: 'Failed to control participant',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Get conference participants
 */
export async function getConferenceParticipants(req: Request, res: Response) {
  try {
    const { conferenceSid } = req.params;
    
    if (!conferenceSid) {
      return res.status(400).json({
        error: 'Conference SID is required'
      });
    }

    console.log(`📋 Getting participants for conference: ${conferenceSid}`);

    const participants = await twilioClient
      .conferences(conferenceSid)
      .participants
      .list();

    res.json({
      success: true,
      participants: participants.map((p: any) => ({
        sid: p.sid,
        label: p.label,
        callSid: p.callSid,
        muted: p.muted,
        hold: p.hold,
        status: p.status,
        startTime: p.startTime,
        endTime: p.endTime
      }))
    });

  } catch (error) {
    console.error('❌ Error getting conference participants:', error);
    res.status(500).json({
      error: 'Failed to get participants',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Hangup a specific call
 */
export async function hangupCall(req: CallRequest, res: Response) {
  try {
    const { callSid } = req.params;
    
    if (!callSid) {
      return res.status(400).json({
        error: 'Call SID is required'
      });
    }

    console.log(`📞 Hanging up call: ${callSid}`);

    const call = await twilioClient
      .calls(callSid)
      .update({ status: 'completed' });

    console.log(`✅ Call ${callSid} hung up successfully`);

    res.json({
      success: true,
      call: {
        sid: call.sid,
        status: call.status,
        endTime: call.endTime
      }
    });

  } catch (error) {
    console.error('❌ Error hanging up call:', error);
    res.status(500).json({
      error: 'Failed to hangup call',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Check if user can make calls (trial account restrictions)
 */
export async function checkCallCapability(req: Request, res: Response) {
  try {
    const { phoneNumber } = req.body;
    
    if (!phoneNumber) {
      return res.status(400).json({
        error: 'Phone number is required'
      });
    }

    // For trial accounts, we need to check if the number is verified
    // This is a simplified check - in production you might want to
    // call Twilio API to check verified numbers
    
    console.log(`🔍 Checking call capability for: ${phoneNumber}`);
    
    // Mock response - in production, you'd check against Twilio verified numbers
    const isVerified = true; // Assume verified for now
    const hasCredits = true; // Assume has credits
    
    res.json({
      canCall: isVerified && hasCredits,
      isVerified,
      hasCredits,
      message: isVerified ? 
        'Ready to make calls' : 
        'Phone number must be verified in Twilio Console for trial accounts'
    });

  } catch (error) {
    console.error('❌ Error checking call capability:', error);
    res.status(500).json({
      error: 'Failed to check call capability',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
