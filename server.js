require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');

const ussdController = require('./controllers/ussdController');
const logger = require('./middleware/logger');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.urlencoded({ extended: false })); // USSD gateways often send form-encoded POSTs
app.use(bodyParser.json());
app.use(morgan('combined'));
app.use(logger);

// Health check
app.get('/', (req, res) => res.send('USSD Node Express App is running'));

// USSD endpoint (example: Africa's Talking will POST here)
app.post('/ussd', ussdController.handleUssd);

// Generic webhook receiver (some gateways send different payloads)
app.post('/webhook/ussd', ussdController.handleUssdGeneric);

app.listen(PORT, () => {
  console.log(`USSD server listening on port ${PORT}`);
});
