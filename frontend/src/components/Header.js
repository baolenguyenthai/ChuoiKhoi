import React from 'react';
import { Link } from 'react-router-dom';
import './Header.css';

function Header({ walletAddress, isConnected, onDisconnect }) {
  /**
   * Rút gọn địa chỉ ví để hiển thị (6 ký tự đầu + ... + 4 ký tự cuối).
   * @param {string} address - Địa chỉ ví đầy đủ.
   * @returns {string} Địa chỉ ví đã được rút gọn.
   */
  const truncateAddress = (address) => {
    if (!address) return '';
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  };

  return (
    <header className="header">
      <div className="header-container">
        <div className="logo">
          <h1>Blockchain Voting</h1>
        </div>

        {isConnected && (
          <nav className="nav">
            <Link to="/" className="nav-link">Danh sách bình chọn</Link>
            <Link to="/create" className="nav-link">Tạo chủ đề</Link>
            <Link to="/history" className="nav-link">Lịch sử bình chọn</Link>
          </nav>
        )}

        <div className="wallet-info">
          {isConnected ? (
            <>
              <span className="wallet-address">
                {truncateAddress(walletAddress)}
              </span>
              <button className="button button-secondary" onClick={onDisconnect}>
                Ngắt kết nối
              </button>
            </>
          ) : (
            <span className="connection-status">Chưa kết nối ví</span>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
