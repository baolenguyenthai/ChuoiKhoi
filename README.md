# Blockchain Voting App - Hướng dẫn chạy dự án

> Tài liệu này hướng dẫn chi tiết cách chạy đồ án từ đầu, cho cả máy **đã cài** và **chưa cài** môi trường cần thiết. Nội dung viết bằng tiếng Việt có dấu.

## 1) Tổng quan dự án
Dự án gồm 3 phần chính:
- **Frontend**: React + Web3.js (thư mục `frontend`)
- **Backend**: Node.js/Express + SQLite (thư mục `backend`)
- **Blockchain**: Solidity Smart Contract + Hardhat (thư mục `contracts`)

> Hợp đồng thông minh đã được deploy lên **Cronos Testnet**.

## 2) Yêu cầu hệ thống
### Bắt buộc
- **Node.js 14+** (khuyến nghị Node.js LTS)
- **NPM** (đi kèm Node.js)
- **Git** (khuyến nghị)
- **MetaMask** (tiện ích mở rộng trình duyệt)

### Khuyến nghị
- macOS / Linux / Windows đều dùng được
- Trình duyệt Chrome/Edge để dùng MetaMask

---

## 3) Trường hợp A — Máy **chưa cài** môi trường
### Bước 1: Cài Node.js
- Tải tại: https://nodejs.org
- Cài bản LTS
- Kiểm tra sau khi cài:
  - `node -v`
  - `npm -v`

### Bước 2: Cài Git (khuyến nghị)
- Tải tại: https://git-scm.com
- Kiểm tra sau khi cài:
  - `git --version`

### Bước 3: Cài MetaMask
- Truy cập: https://metamask.io
- Cài extension và tạo ví

### Bước 4: Tải dự án
- Nếu có Git:
  - `git clone <link_repo>`
- Nếu không có Git:
  - Tải .zip và giải nén

---

## 4) Trường hợp B — Máy **đã cài** môi trường
Bạn có thể bỏ qua các bước cài Node.js/Git/MetaMask và chuyển sang phần chạy dự án.

---

## 5) Chạy dự án tự động (khuyến nghị)
### macOS / Linux
1. Mở terminal tại thư mục dự án
2. Chạy:
   - `chmod +x setup.sh`
   - `./setup.sh`

### Windows
1. Mở PowerShell/CMD tại thư mục dự án
2. Chạy:
   - `setup.bat`

Script sẽ tự động:
- Cài dependencies cho root, backend, frontend
- Tạo file `backend/.env` từ `backend/.env.example` nếu chưa có
- In hướng dẫn bước tiếp theo

---

## 6) Chạy dự án thủ công (nếu không dùng script)
### Bước 1: Cài dependencies
- Root:
  - `npm install`
- Backend:
  - `cd backend`
  - `npm install`
  - `cd ..`
- Frontend:
  - `cd frontend`
  - `npm install`
  - `cd ..`

### Bước 2: Tạo file môi trường cho backend
- Nếu chưa có `backend/.env`:
  - Sao chép từ `backend/.env.example`
  - Cập nhật các biến cần thiết theo hướng dẫn

---

## 7) Cấu hình Cronos Testnet (khuyến nghị)
### Frontend
Mở file `frontend/.env` và đảm bảo có các giá trị:
- `REACT_APP_API_URL=http://localhost:5001/api`
- `REACT_APP_CONTRACT_ADDRESS=0xaC6b3e3C9db20E9ee7fF66C6a4AEcb2Fe60AB218`
- `REACT_APP_CHAIN_ID=338`
- `REACT_APP_RPC_URL=https://evm-t3.cronos.org`

### Backend
Mở file `backend/.env` và đảm bảo có các giá trị:
- `PORT=5001`
- `BLOCKCHAIN_RPC_URL=https://evm-t3.cronos.org`
- `CONTRACT_ADDRESS=0xaC6b3e3C9db20E9ee7fF66C6a4AEcb2Fe60AB218`
- `NETWORK_ID=338`
- `NETWORK_NAME=Cronos Testnet`

---

## 8) Hướng dẫn deploy contract lên Cronos Testnet
### Bước 1: Chuẩn bị ví và CRO testnet
- Tạo/ dùng ví MetaMask
- Lấy CRO testnet từ faucet của Cronos

### Bước 2: Cập nhật private key cho Hardhat
- Mở `contracts/hardhat.config.ts`
- Thay giá trị `accounts` bằng private key của ví có CRO testnet
- **Không commit private key lên Git**

### Bước 3: Cài dependencies cho contracts
- Vào thư mục `contracts` và chạy `npm install`

### Bước 4: Deploy bằng Ignition
- Chạy lệnh:
  - `npx hardhat ignition deploy --network cronos ignition/modules/DecentralizedVoting.ts`

### Bước 5: Lấy địa chỉ contract vừa deploy
- Xem trên terminal sau khi deploy, hoặc
- Mở file `contracts/ignition/deployments/chain-338/deployed_addresses.json`

### Bước 6: Cập nhật cấu hình ứng dụng
- Frontend: sửa `frontend/.env`
  - `REACT_APP_CONTRACT_ADDRESS=<địa_chỉ_contract_mới>`
- Backend: sửa `backend/.env`
  - `CONTRACT_ADDRESS=<địa_chỉ_contract_mới>`

---

## 9) Khởi chạy các dịch vụ
### Trường hợp dùng Cronos Testnet (khuyến nghị)
Mở **2 terminal** riêng, chạy lần lượt:

#### Terminal 1 — Backend API
- Ở thư mục gốc dự án:
  - `npm run start-backend`

#### Terminal 2 — Frontend
- Ở thư mục gốc dự án:
  - `npm run start-frontend`

### Trường hợp dùng Hardhat Local (tùy chọn)
Nếu muốn chạy blockchain local:
1) Chạy Hardhat node:
   - `cd contracts`
   - `npx hardhat node`
2) Deploy lại contract local và cập nhật `backend/.env` + `frontend/.env`
3) Chạy backend + frontend như trên

---

## 10) URL quan trọng
- Frontend: http://localhost:3000
- Backend API: http://localhost:5001
- Cronos Testnet RPC: https://evm-t3.cronos.org

---

## 11) Lưu ý khi dùng MetaMask (Cronos Testnet)
- Mở MetaMask, **Add network**: Cronos Testnet
  - RPC URL: `https://evm-t3.cronos.org`
  - Chain ID: `338`
  - Explorer: `https://testnet.cronoscan.com`
- Đảm bảo ví đang ở đúng mạng Cronos Testnet trước khi thao tác

---

## 12) Xử lý lỗi thường gặp
- **Lỗi thiếu node_modules**: chạy lại `npm install`
- **Không kết nối MetaMask**: kiểm tra đúng mạng Cronos Testnet
- **Frontend không gọi API**: kiểm tra backend đang chạy ở port 5001
- **Sai contract address**: cập nhật đúng địa chỉ trong `frontend/.env` và `backend/.env`

---

## 13) Tài liệu tham khảo
- QUICKSTART.md
- DEPLOYMENT.md
- CONFIG_EXAMPLES.md
- contracts/README.md
