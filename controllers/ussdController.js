const sessionStore = require('../lib/sessionStore');
const airtimeService = require('../services/airtimeService');

// Utility: sanitize user input
function safeTrim(input) {
  if (input === undefined || input === null) return '';
  return String(input).trim();
}

/**
 * Example menu flow:
 * - initial menu: language -> main menu
 * - main menu: 1 Check Balance, 2 Buy Airtime, 3 Exit
 * - Buy Airtime: ask amount -> confirm -> process
 */

async function handleUssd(req, res) {
  // Africa's Talking sends: sessionId, serviceCode, phoneNumber, text
  const { sessionId, serviceCode, phoneNumber } = req.body;
  const rawText = req.body.text ?? ''; // concatenated string of inputs e.g. "1*2*100"
  const text = safeTrim(rawText);

  const msisdn = safeTrim(phoneNumber) || 'unknown';
  const sessionKey = `ussd:${sessionId || msisdn}`;

  // Retrieve session
  let session = await sessionStore.getSession(sessionKey) || { step: 'start', data: {} };

  // parse user input tokens (Africa's Talking uses '*' separators)
  const entries = text === '' ? [] : text.split('*');

  // Determine current input (last entered token)
  const currentInput = entries.length ? entries[entries.length - 1] : '';

  // Navigation helper
  async function endSession(message) {
    // Respond with END <message>
    const response = `END ${message}`;
    res.set('Content-Type', 'text/plain');
    await sessionStore.deleteSession(sessionKey);
    return res.send(response);
  }

  async function continueSession(message) {
    // Respond with CON <message>
    const response = `CON ${message}`;
    res.set('Content-Type', 'text/plain');
    await sessionStore.setSession(sessionKey, session, 300);
    return res.send(response);
  }

  try {
    // If session is fresh (no text) show initial menu
    if (entries.length === 0) {
      session.step = 'mainMenu';
      session.data = {};
      const message = [
        'Welcome to Acme USSD service',
        '1. Check Balance',
        '2. Buy Airtime',
        '3. Exit'
      ].join('\n');
      return continueSession(message);
    }

    // Handle steps based on session
    if (session.step === 'mainMenu') {
      if (currentInput === '1') {
        // Check Balance
        // (example: fetch from external service or stored user data)
        const balance = 'KES 123.45'; // placeholder
        return endSession(`Your balance is ${balance}`);
      } else if (currentInput === '2') {
        session.step = 'askAmount';
        return continueSession('Enter amount to buy (KES):');
      } else if (currentInput === '3') {
        return endSession('Thank you for using our service.');
      } else {
        // invalid
        return continueSession('Invalid choice. Please select:\n1. Check Balance\n2. Buy Airtime\n3. Exit');
      }
    }

    if (session.step === 'askAmount') {
      // validate amount
      const amount = parseFloat(currentInput);
      if (Number.isNaN(amount) || amount <= 0) {
        return continueSession('Invalid amount. Enter numeric amount (e.g. 50):');
      }
      session.data.amount = amount;
      session.data.phone = msisdn;
      session.step = 'confirmBuy';
      return continueSession(`You will buy KES ${amount} airtime for ${msisdn}.\n1. Confirm\n2. Cancel`);
    }

    if (session.step === 'confirmBuy') {
      if (currentInput === '1') {
        // process purchase
        const { amount, phone } = session.data;
        // call example airtime service (simulate or integrate with provider)
        const result = await airtimeService.buyAirtime({ phone, amount });

        if (result.success) {
          return endSession(`Success: KES ${amount} airtime sent to ${phone}. Ref: ${result.reference}`);
        } else {
          // failure
          return endSession(`Failed to send airtime: ${result.error || 'Unknown error'}`);
        }
      } else {
        return endSession('Transaction cancelled. Thank you.');
      }
    }

    // Fallback
    return endSession('An error occurred. Please try again later.');
  } catch (err) {
    console.error('USSD handler error', err);
    return endSession('Service temporarily unavailable. Try again later.');
  }
}

/**
 * Generic handler for gateways that post JSON and expect JSON responses.
 * Example payload (generic):
 * {
 *   "sessionId":"123",
 *   "phoneNumber":"+2547....",
 *   "text":"1*2",
 *   "serviceCode":"*123#"
 * }
 */
async function handleUssdGeneric(req, res) {
  const payload = req.body || {};
  // Defer to the main handler but we need to translate response format (we'll call handleUssd-like logic)
  // For simplicity, we call the same handleUssd by copying expected fields
  // But handleUssd responds directly (text/plain), so here we'll implement a minimal JSON-returning flow.

  // Extract similar values
  const sessionId = payload.sessionId ?? payload.session_id ?? payload.session;
  const phoneNumber = payload.phoneNumber ?? payload.phone;
  const text = payload.text ?? '';

  // Use the same sessionKey idea
  const sessionKey = `ussd:${sessionId || phoneNumber}`;
  let session = await sessionStore.getSession(sessionKey) || { step: 'start', data: {} };

  const entries = text === '' ? [] : String(text).split('*');
  const currentInput = entries.length ? entries[entries.length - 1] : '';

  const respond = async ({ type = 'CON', message = '' }) => {
    if (type === 'END') {
      await sessionStore.deleteSession(sessionKey);
    } else {
      await sessionStore.setSession(sessionKey, session, 300);
    }
    return res.json({ type, message });
  };

  try {
    if (entries.length === 0) {
      session.step = 'mainMenu';
      session.data = {};
      const message = [
        'Welcome to Acme USSD service',
        '1. Check Balance',
        '2. Buy Airtime',
        '3. Exit'
      ].join('\n');
      return respond({ type: 'CON', message });
    }

    if (session.step === 'mainMenu') {
      if (currentInput === '1') {
        const balance = 'KES 123.45';
        return respond({ type: 'END', message: `Your balance is ${balance}` });
      } else if (currentInput === '2') {
        session.step = 'askAmount';
        return respond({ type: 'CON', message: 'Enter amount to buy (KES):' });
      } else if (currentInput === '3') {
        return respond({ type: 'END', message: 'Thank you for using our service.' });
      } else {
        return respond({ type: 'CON', message: 'Invalid choice. Please select:\n1. Check Balance\n2. Buy Airtime\n3. Exit' });
      }
    }

    if (session.step === 'askAmount') {
      const amount = parseFloat(currentInput);
      if (Number.isNaN(amount) || amount <= 0) {
        return respond({ type: 'CON', message: 'Invalid amount. Enter numeric amount (e.g. 50):' });
      }
      session.data.amount = amount;
      session.data.phone = phoneNumber;
      session.step = 'confirmBuy';
      return respond({ type: 'CON', message: `You will buy KES ${amount} airtime for ${phoneNumber}.\n1. Confirm\n2. Cancel` });
    }

    if (session.step === 'confirmBuy') {
      if (currentInput === '1') {
        const { amount, phone } = session.data;
        const result = await airtimeService.buyAirtime({ phone, amount });
        if (result.success) {
          return respond({ type: 'END', message: `Success: KES ${amount} airtime sent to ${phone}. Ref: ${result.reference}` });
        } else {
          return respond({ type: 'END', message: `Failed to send airtime: ${result.error || 'Unknown error'}` });
        }
      } else {
        return respond({ type: 'END', message: 'Transaction cancelled. Thank you.' });
      }
    }

    return respond({ type: 'END', message: 'An error occurred. Please try again later.' });
  } catch (err) {
    console.error('Generic USSD handler error', err);
    return respond({ type: 'END', message: 'Service temporarily unavailable. Try again later.' });
  }
}

module.exports = {
  handleUssd,
  handleUssdGeneric
};
