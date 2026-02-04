@echo off
REM Blockchain Voting System - Setup Script for Windows
REM Run this script to setup the entire project

echo.
echo ========================================
echo Blockchain Voting System - Setup Script
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo X Node.js is not installed. Please install Node.js first.
    exit /b 1
)

echo ^/ Node.js is installed
echo ^/ NPM is installed
echo.

REM Install root dependencies
echo Installing root dependencies...
call npm install
echo ^/ Root dependencies installed
echo.

REM Install backend dependencies
echo Installing backend dependencies...
cd backend
call npm install
cd ..
echo ^/ Backend dependencies installed
echo.

REM Install frontend dependencies
echo Installing frontend dependencies...
cd frontend
call npm install
cd ..
echo ^/ Frontend dependencies installed
echo.

REM Create .env file if it doesn't exist
if not exist backend\.env (
    echo Creating backend .env file...
    copy backend\.env.example backend\.env
    echo ^/ Created backend\.env (please update with your values)
)

echo.
echo ========================
echo Setup completed successfully!
echo ========================
echo.
echo Next steps:
echo 1. Start blockchain: cd contracts ^& npx hardhat node
echo 2. Start backend: npm run start-backend
echo 3. Start frontend: npm run start-frontend
echo.
echo URLs:
echo - Frontend: http://localhost:3000
echo - Backend API: http://localhost:5000
echo - Blockchain RPC: http://127.0.0.1:8545
echo.
echo Documentation: See README.md and QUICKSTART.md
pause
