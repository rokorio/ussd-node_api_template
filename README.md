# USSD Node Express App

A sample USSD application built with Node.js and Express. This project demonstrates a multi-step USSD menu, session storage in Redis, and pluggable services (e.g., airtime top-up).

## Features
- Express server with `/ussd` endpoint for Africa's Talking-style POSTs (form urlencoded)
- Generic webhook endpoint `/webhook/ussd` that returns JSON
- Redis-backed session store with memory fallback
- Example airtime purchase flow
- Clear separation of controllers and services

## Getting started

1. Clone the repo
2. Install dependencies:
```bash
npm install
