# Hướng Dẫn Cài Đặt và Chạy Ứng Dụng Blockchain Voting

## Tổng Quan
Ứng dụng bình chọn phi tập trung sử dụng:
- **Frontend**: React + Web3.js
- **Backend**: Node.js/Express + SQLite
- **Blockchain**: Solidity Smart Contract (Hardhat)
- **Wallet**: MetaMask

## Yêu Cầu Hệ Thống
- **Node.js**: Phiên bản 14+ (khuyến nghị 18+)
- **MetaMask**: Extension cho trình duyệt (Chrome/Firefox)
- **Git**: Để clone repository (tùy chọn, nếu tải từ GitHub)
- **Hệ điều hành**: Windows 10/11 hoặc macOS 10.15+

## Bước 1: Tải và Giải Nén Dự Án
1. Tải file `.zip` từ Google Drive của bạn.
2. Giải nén file `.zip` vào một thư mục trên máy tính (ví dụ: `C:\Projects\` trên Windows hoặc `/Users/YourName/Projects/` trên macOS).
3. Mở Command Prompt (Windows) hoặc Terminal (macOS) và điều hướng đến thư mục đã giải nén:
   - Windows: `cd C:\Projects\BlockChainVotingApp`
   - macOS: `cd /Users/YourName/Projects/BlockChainVotingApp`

## Bước 2: Cài Đặt Node.js
Nếu chưa có Node.js:
1. Truy cập [https://nodejs.org/](https://nodejs.org/) và tải phiên bản LTS (khuyến nghị).
2. Cài đặt theo hướng dẫn trên trang web.
3. Kiểm tra cài đặt:
   - Mở Command Prompt/Terminal và chạy: `node --version` (phải hiển thị phiên bản, ví dụ: v18.17.0)
   - Chạy: `npm --version` (phải hiển thị phiên bản npm)

## Bước 3: Cài Đặt MetaMask
1. Truy cập [https://metamask.io/](https://metamask.io/) và cài đặt extension cho trình duyệt của bạn.
2. Tạo ví mới hoặc import ví hiện có.
3. Thêm mạng Cronos Testnet vào MetaMask:
   - Mở MetaMask > Settings > Networks > Add Network.
   - Network Name: Cronos Testnet
   - RPC URL: https://evm-t3.cronos.org (hoặc http://127.0.0.1:8545 nếu dùng local)
   - Chain ID: 338
   - Currency Symbol: TCRO
   - Block Explorer URL: https://testnet.cronoscan.com
4. Chuyển sang mạng Cronos Testnet.

## Bước 4: Cài Đặt Dependencies
1. Trong thư mục dự án (đã giải nén), chạy lệnh sau để cài đặt tất cả dependencies:
   ```
   npm run install-all
   cd contracts && npm install
   ```
   - Lệnh `npm run install-all` sẽ cài đặt dependencies cho root, backend, và frontend.
   - Sau đó cài đặt cho contracts.
   - Quá trình có thể mất vài phút. Đảm bảo không có lỗi.

## Bước 5: Khởi Động Blockchain
- **Nếu dùng local blockchain (khuyến nghị cho testing)**: 
  1. Mở một cửa sổ Command Prompt/Terminal mới và chạy:
     ```
     npx hardhat node
     ```
     - Điều này sẽ khởi động blockchain local trên http://127.0.0.1:8545.
- **Nếu dùng Cronos Testnet**: Bỏ qua bước này, ứng dụng sẽ kết nối trực tiếp với testnet (cần internet và TCRO trong ví để thực hiện transactions).

## Bước 6: Cấu Hình Smart Contract
Ứng dụng sử dụng contract đã được deploy sẵn trên Cronos Testnet. Địa chỉ contract: `0xaC6b3e3C9db20E9ee7fF66C6a4AEcb2Fe60AB218`.

Nếu bạn muốn deploy contract mới (tùy chọn, ví dụ cho local testing):
1. Mở một cửa sổ Command Prompt/Terminal mới (trong thư mục dự án) và chạy:
   ```
   cd contracts
   npx hardhat ignition deploy ignition/modules/DecentralizedVoting.ts --network localhost  # Cho local
   # Hoặc
   npx hardhat ignition deploy ignition/modules/DecentralizedVoting.ts --network cronos  # Cho Cronos testnet (cần tài khoản với TCRO)
   ```
   - Sao chép địa chỉ contract từ output và sử dụng trong bước tiếp theo.

## Bước 7: Cấu Hình Environment Variables
1. Tạo file `.env` trong thư mục `backend/`:
   ```
   BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545  # Dùng localhost nếu chạy local blockchain
   CONTRACT_ADDRESS=0xaC6b3e3C9db20E9ee7fF66C6a4AEcb2Fe60AB218  # Địa chỉ contract mặc định trên Cronos
   PORT=5000
   ```
   - Nếu bạn deploy contract mới ở bước 6, thay `CONTRACT_ADDRESS` bằng địa chỉ mới.

2. Tạo file `.env` trong thư mục `frontend/`:
   ```
   REACT_APP_API_URL=http://localhost:5000/api
   REACT_APP_CONTRACT_ADDRESS=0xaC6b3e3C9db20E9ee7fF66C6a4AEcb2Fe60AB218  # Địa chỉ contract mặc định
   REACT_APP_RPC_URL=http://127.0.0.1:8545  # Dùng localhost nếu chạy local
   ```
   - Nếu dùng Cronos testnet, thay `REACT_APP_RPC_URL` thành `https://evm-t3.cronos.org`.

## Bước 8: Khởi Động Backend
1. Mở một cửa sổ Command Prompt/Terminal mới (trong thư mục dự án) và chạy:
   ```
   npm run start-backend
   ```
   - Backend sẽ chạy trên http://localhost:5000.
   - Bạn sẽ thấy thông báo "Server running on port 5000".

## Bước 9: Khởi Động Frontend
1. Mở một cửa sổ Command Prompt/Terminal mới (trong thư mục dự án) và chạy:
   ```
   npm run start-frontend
   ```
   - Frontend sẽ chạy trên http://localhost:3000.
   - Trình duyệt sẽ tự động mở. Nếu không, truy cập http://localhost:3000.

## Bước 10: Sử Dụng Ứng Dụng
1. Kết nối MetaMask với ứng dụng bằng cách click "Connect Wallet".
2. Tạo topic bình chọn mới.
3. Vote trên các topic.
4. Xem kết quả và lịch sử vote.

## Xử Lý Lỗi Thường Gặp
- **Lỗi "MetaMask not installed"**: Đảm bảo đã cài MetaMask và refresh trang.
- **Lỗi kết nối RPC**: Kiểm tra hardhat node đang chạy (cho local) hoặc internet (cho Cronos testnet), và MetaMask kết nối đúng mạng.
- **Lỗi "insufficient funds" trên Cronos**: Cần TCRO testnet trong ví. Faucet tại https://cronos.org/faucet.
- **Lỗi dependencies**: Chạy lại `npm run install-all && cd contracts && npm install`.
- **Port conflict**: Nếu port 3000/5000 bị chiếm, thay đổi trong `.env` hoặc kill process.

## Lệnh Tắt Ứng Dụng
- Dừng các terminal bằng Ctrl+C.
- Đóng trình duyệt.

## Hỗ Trợ
Nếu gặp vấn đề, kiểm tra file README.md hoặc liên hệ hỗ trợ. Đảm bảo tất cả bước được thực hiện theo thứ tự.