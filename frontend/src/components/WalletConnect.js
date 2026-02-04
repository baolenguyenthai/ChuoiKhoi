import React from 'react';
import './WalletConnect.css';

function WalletConnect({ onConnect, loading }) {
  return (
    <div className="wallet-connect-container">
      <div className="wallet-connect-card">
        <div className="icon">🔐</div>
        <h2>Kết nối ví MetaMask</h2>
        <p className="description">
          Để sử dụng ứng dụng bình chọn blockchain, bạn cần kết nối ví MetaMask của mình.
        </p>

        <div className="features">
          <h3>Tính năng:</h3>
          <ul>
            <li>✅ Xem danh sách các chủ đề bình chọn</li>
            <li>✅ Tạo chủ đề bình chọn mới</li>
            <li>✅ Bình chọn trên blockchain</li>
            <li>✅ Xem lịch sử giao dịch bình chọn</li>
          </ul>
        </div>

        <button 
          className="button button-primary button-large"
          onClick={onConnect}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner-small"></span>
              Đang kết nối...
            </>
          ) : (
            <>
              🦊 Kết nối MetaMask
            </>
          )}
        </button>

        <div className="info-box">
          <p>
            <strong>Lưu ý:</strong> Đảm bảo MetaMask đã được cài đặt trên trình duyệt của bạn.
            Nếu chưa cài đặt, vui lòng tải về từ 
            <a href="https://metamask.io" target="_blank" rel="noopener noreferrer"> metamask.io</a>
          </p>
        </div>
      </div>
    </div>
  );
}

export default WalletConnect;
