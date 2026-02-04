import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { formatVietnamDateTime } from '../utils/time';
import './VotingHistory.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function VotingHistory({ walletAddress }) {
  const [history, setHistory] = useState([]);
  const [topics, setTopics] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchVotingHistory();
  }, [walletAddress]);

  /**
   * Lấy lịch sử bình chọn của người dùng từ API.
   */
  const fetchVotingHistory = async () => {
    try {
      setLoading(true);

      // Fetch voting history for user
      const historyResponse = await axios.get(
        `${API_BASE_URL}/voting-history/${walletAddress}`
      );
      setHistory(historyResponse.data);

      // Fetch topic details for each vote
      const topicsMap = {};
      const topicsResponse = await axios.get(`${API_BASE_URL}/topics`);
      
      topicsResponse.data.forEach(topic => {
        topicsMap[topic.topic_id || topic.id] = topic;
      });
      
      setTopics(topicsMap);
    } catch (err) {
      console.error('Error fetching voting history:', err);
      setError('Không thể tải lịch sử bình chọn');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Đang tải lịch sử bình chọn...</p>
      </div>
    );
  }

  return (
    <div className="voting-history-container">
      <div className="history-header">
        <h2>Lịch sử bình chọn của tôi</h2>
        <span className="history-count">Tổng cộng: {history.length} bình chọn</span>
      </div>

      {error && <div className="error-message">{error}</div>}

      {history.length === 0 ? (
        <div className="no-history">
          <p>Bạn chưa bình chọn cho chủ đề nào</p>
          <Link to="/" className="button button-primary">
            Xem danh sách bình chọn
          </Link>
        </div>
      ) : (
        <div className="history-table-container">
          <table className="history-table">
            <thead>
              <tr>
                <th>Chủ đề</th>
                <th>Lựa chọn của bạn</th>
                <th>Thời gian bình chọn</th>
                <th>Hash giao dịch</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {history.map((vote, index) => {
                const topic = topics[vote.topic_id];
                const selectedOption = topic && topic.options 
                  ? topic.options[vote.option_index] 
                  : `Lựa chọn ${vote.option_index}`;

                return (
                  <tr key={vote.id || index}>
                    <td className="topic-cell">
                      {topic ? (
                        <Link to={`/topic/${vote.topic_id}`} className="topic-link">
                          {topic.title}
                        </Link>
                      ) : (
                        <span className="unknown">{vote.topic_id}</span>
                      )}
                    </td>
                    <td className="option-cell">{selectedOption}</td>
                    <td className="time-cell">
                      {formatVietnamDateTime(vote.timestamp)}
                    </td>
                    <td className="hash-cell">
                      <code className="transaction-hash">
                        {vote.transaction_hash.substring(0, 8)}...{vote.transaction_hash.substring(vote.transaction_hash.length - 6)}
                      </code>
                    </td>
                    <td className="status-cell">
                      <span className={`status-badge ${vote.status}`}>
                        {vote.status === 'confirmed' ? '✓ Xác nhận' : vote.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="info-box">
        <strong>ℹ️ Thông tin:</strong>
        <p>
          Lịch sử bình chọn được lưu trữ trên blockchain và cơ sở dữ liệu của hệ thống.
          Mỗi bình chọn được ghi lại với một hash giao dịch duy nhất để đảm bảo tính minh bạch và bảo mật.
        </p>
      </div>
    </div>
  );
}

export default VotingHistory;
