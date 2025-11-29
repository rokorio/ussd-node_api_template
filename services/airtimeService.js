const axios = require('axios');
const crypto = require('crypto');

async function buyAirtime({ phone, amount }) {
  // Validate phone & amount
  if (!phone || !amount || amount <= 0) {
    return { success: false, error: 'Invalid parameters' };
  }

  // Simulate network call latency
  await new Promise((r) => setTimeout(r, 500));

  // Example: if you have Africa's Talking, you'd call their airtime endpoint here
  // For demo we simulate success:
  const reference = crypto.randomBytes(6).toString('hex').toUpperCase();

  // Simulate occasional failure for demonstration
  if (amount > 10000) {
    return { success: false, error: 'Amount exceeds limit' };
  }

  return { success: true, reference };
}

module.exports = {
  buyAirtime
};
