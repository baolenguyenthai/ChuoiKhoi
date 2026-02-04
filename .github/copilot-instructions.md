# Blockchain Voting System - Project Setup

## Project Overview
Hệ thống bình chọn phi tập trung sử dụng:
- **Frontend**: React + Web3.js
- **Backend**: Node.js/Express + SQLite
- **Blockchain**: Solidity Smart Contract
- **Wallet**: MetaMask Integration

## Getting Started

### Prerequisites
- Node.js 14+
- MetaMask browser extension
- Hardhat (for local blockchain)

### Quick Setup
1. Run `npm run install-all` to install all dependencies
2. Start blockchain: `npx hardhat node`
3. Start backend: `cd backend && npm start`
4. Start frontend: `cd frontend && npm start`

### Documentation
- [README.md](./README.md) - Full documentation
- [QUICKSTART.md](./QUICKSTART.md) - Quick setup guide
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Production deployment
- [CONFIG_EXAMPLES.md](./CONFIG_EXAMPLES.md) - Configuration examples
- [BLOCKCHAIN_SETUP.md](./BLOCKCHAIN_SETUP.md) - Blockchain setup

## Project Structure
```
blockchain-voting-app/
├── backend/          # Node.js/Express server
├── frontend/         # React application
├── contracts/        # Solidity smart contracts
├── README.md         # Full documentation
├── QUICKSTART.md     # Quick start guide
├── DEPLOYMENT.md     # Deployment guide
└── CONFIG_EXAMPLES.md # Configuration examples
```

## Key URLs
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Blockchain RPC: http://127.0.0.1:8545

## API Endpoints

### Topics
- `GET /api/topics` - List all topics
- `GET /api/topics/:id` - Get topic details
- `POST /api/topics` - Create new topic

### Voting
- `POST /api/vote` - Record a vote
- `GET /api/voting-history/:address` - Get user voting history

### Wallet
- `POST /api/wallet/connect` - Connect wallet
- `GET /api/health` - Health check

## Development Commands

```bash
# Install all dependencies
npm run install-all

# Start backend
npm run start-backend

# Start frontend
npm run start-frontend

# Start blockchain (from contracts folder)
npx hardhat node

# Build frontend
npm run build-frontend
```

## Features
- ✅ MetaMask wallet connection
- ✅ Create voting topics
- ✅ Vote on topics
- ✅ View voting results in real-time
- ✅ Voting history with transaction hashes
- ✅ Blockchain integration
- ✅ SQLite database for persistence

## Support
For issues or questions, refer to the documentation files or check the Troubleshooting section in README.md
