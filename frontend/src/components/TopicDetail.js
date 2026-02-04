import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ethers } from 'ethers';
import votingAbi from '../abi/DecentralizedVoting.json';
import { formatVietnamDate, formatVietnamDateTime } from '../utils/time';
/* global BigInt */
import './TopicDetail.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const CONTRACT_ADDRESS = process.env.REACT_APP_CONTRACT_ADDRESS;
const RPC_URL = process.env.REACT_APP_RPC_URL;
function TopicDetail({ walletAddress, web3 }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [topic, setTopic] = useState(null);
  const [votes, setVotes] = useState([]);
  const [voteCounts, setVoteCounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [userVoted, setUserVoted] = useState(false);
  const [userVoteTxHash, setUserVoteTxHash] = useState(null);
  const [userVoteOptionIndex, setUserVoteOptionIndex] = useState(null);
  const [userVoteSource, setUserVoteSource] = useState(null);
  const [syncingOnChain, setSyncingOnChain] = useState(false);

  /**
   * Kiểm tra xem lỗi có phải do người dùng từ chối giao dịch không.
   * @param {Error} err - Đối tượng lỗi.
   * @returns {boolean} True nếu là lỗi từ chối của người dùng.
   */
  const isUserRejected = (err) => {
    const code = err?.code || err?.error?.code || err?.info?.error?.code;
    const message = (err?.message || err?.error?.message || err?.info?.error?.message || '').toLowerCase();
    return (
      code === 4001 ||
      code === 'ACTION_REJECTED' ||
      message.includes('user rejected') ||
      message.includes('user denied') ||
      message.includes('action rejected')
    );
  };

  useEffect(() => {
    fetchTopicData();
  }, [id, walletAddress]);

  /**
   * Lấy dữ liệu chi tiết của chủ đề và phiếu bầu từ API.
   */
  const fetchTopicData = async () => {
    try {
      setLoading(true);
      const topicResponse = await axios.get(`${API_BASE_URL}/topics/${id}`);
      setTopic(topicResponse.data);

      const votesResponse = await axios.get(`${API_BASE_URL}/topics/${id}/votes`);
      setVotes(votesResponse.data);

      // Calculate vote counts
      const options = topicResponse.data.options || [];
      const counts = new Array(options.length).fill(0);
      votesResponse.data.forEach(vote => {
        if (vote.option_index >= 0 && vote.option_index < counts.length) {
          counts[vote.option_index]++;
        }
      });
      setVoteCounts(counts);

      // Check if user already voted (SQLite)
      const userVotes = walletAddress
        ? votesResponse.data.filter(
            vote =>
              vote.voter_address &&
              vote.voter_address.toLowerCase() === walletAddress.toLowerCase()
          )
        : [];
      if (userVotes.length > 0) {
        const latestVote = userVotes[0];
        setUserVoted(true);
        const isOnChainSynced = String(latestVote.transaction_hash || '').startsWith('onchain:');
        setUserVoteTxHash(isOnChainSynced ? null : latestVote.transaction_hash);
        setUserVoteOptionIndex(latestVote.option_index);
        setUserVoteSource(isOnChainSynced ? 'onchain' : 'sqlite');
      } else {
        setUserVoted(false);
        setUserVoteTxHash(null);
        setUserVoteOptionIndex(null);
        setUserVoteSource(null);
      }

      // Nếu SQLite bị xoá, fallback kiểm tra on-chain
      if (
        walletAddress &&
        CONTRACT_ADDRESS &&
        RPC_URL &&
        userVotes.length === 0
      ) {
        try {
          const rpcProvider = new ethers.JsonRpcProvider(RPC_URL);
          const rpcContract = new ethers.Contract(CONTRACT_ADDRESS, votingAbi, rpcProvider);
          const votedOnChain = await rpcContract.hasUserVoted(BigInt(id), walletAddress);
          if (votedOnChain) {
            const onChainVotes = await rpcContract.getTopicVotes(BigInt(id));
            const matched = onChainVotes.find(
              vote => vote.voter && vote.voter.toLowerCase() === walletAddress.toLowerCase()
            );
            if (matched) {
              setUserVoted(true);
              setUserVoteTxHash(null);
              setUserVoteOptionIndex(Number(matched.optionIndex));
              setUserVoteSource('onchain');

              if (!syncingOnChain) {
                setSyncingOnChain(true);
                try {
                  await axios.post(`${API_BASE_URL}/sync/topic/${id}`);
                  const refreshedVotes = await axios.get(`${API_BASE_URL}/topics/${id}/votes`);
                  setVotes(refreshedVotes.data);
                  const refreshedCounts = new Array(options.length).fill(0);
                  refreshedVotes.data.forEach(vote => {
                    if (vote.option_index >= 0 && vote.option_index < refreshedCounts.length) {
                      refreshedCounts[vote.option_index]++;
                    }
                  });
                  setVoteCounts(refreshedCounts);
                } finally {
                  setSyncingOnChain(false);
                }
              }
            }
          }
        } catch (_) {
          // ignore on-chain fallback errors
        }
      }
    } catch (err) {
      console.error('Error fetching topic:', err);
      setError('Không thể tải chi tiết chủ đề');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý hành động bình chọn của người dùng.
   */
  const handleVote = async () => {
    if (selectedOption === null) {
      setError('Vui lòng chọn một lựa chọn');
      return;
    }

    if (userVoted) {
      setError('Bạn đã bình chọn cho chủ đề này rồi');
      return;
    }

    try {
      setVoting(true);
      setError(null);

      if (!CONTRACT_ADDRESS) {
        setError('Thiếu cấu hình REACT_APP_CONTRACT_ADDRESS');
        return;
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, votingAbi, signer);

      // Kiểm tra on-chain để tránh trường hợp SQLite bị xoá nhưng on-chain đã có vote
      const votedOnChain = await contract.hasUserVoted(BigInt(id), walletAddress);
      if (votedOnChain) {
        let onChainOptionIndex = null;
        try {
          const onChainVotes = await contract.getTopicVotes(BigInt(id));
          const matched = onChainVotes.find(
            vote => vote.voter && vote.voter.toLowerCase() === walletAddress.toLowerCase()
          );
          if (matched) {
            onChainOptionIndex = Number(matched.optionIndex);
          }
        } catch (_) {
          // ignore parsing errors
        }
        setUserVoted(true);
        setUserVoteTxHash(null);
        setUserVoteOptionIndex(onChainOptionIndex);
        setUserVoteSource('onchain');
        setError('Dữ liệu bình chọn này đã lưu trên Cronos Testnet rồi. Bạn không thể bình chọn lại.');
        return;
      }

      // Gửi giao dịch vote on-chain
      const tx = await contract.vote(BigInt(id), selectedOption);
      const receipt = await tx.wait();

      // Lưu lịch sử vào backend (giữ UI hiện tại)
      await axios.post(`${API_BASE_URL}/vote`, {
        transactionHash: tx.hash,
        voterAddress: walletAddress,
        topicId: id,
        optionIndex: selectedOption
      });

      setSuccess(`Bình chọn thành công! Hash: ${tx.hash}`);
      setUserVoted(true);
      setUserVoteTxHash(tx.hash);
      setUserVoteOptionIndex(selectedOption);
      setUserVoteSource('sqlite');
      setSelectedOption(null);

      // Refresh data
      setTimeout(() => {
        fetchTopicData();
        setSuccess(null);
      }, 2000);
    } catch (err) {
      console.error('Error voting:', err);
      if (isUserRejected(err)) {
        setError('Hành động bị huỷ bỏ');
        return;
      }
      setError(err.response?.data?.error || 'Lỗi khi bình chọn');
    } finally {
      setVoting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Đang tải chi tiết chủ đề...</p>
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="error-page">
        <h2>Chủ đề không tìm thấy</h2>
        <button className="button button-primary" onClick={() => navigate('/')}>
          Quay lại danh sách
        </button>
      </div>
    );
  }

  const totalVotes = voteCounts.reduce((a, b) => a + b, 0);

  return (
    <div className="topic-detail-container">
      <div className="topic-detail-card">
        <div className="detail-header">
          <h2>{topic.title}</h2>
          <span className={`status ${topic.status}`}>
            {topic.status === 'active' ? '🟢 Đang diễn ra' : '🔴 Đã đóng'}
          </span>
        </div>

        <div className="detail-description">
          <p>{topic.description}</p>
        </div>

        <div className="topic-info">
          <div className="info-row">
            <span className="label">Người tạo:</span>
            <span className="value">{topic.creator_address}</span>
          </div>
          <div className="info-row">
            <span className="label">Ngày tạo:</span>
            <span className="value">{formatVietnamDate(topic.created_at)}</span>
          </div>
          <div className="info-row">
            <span className="label">Tổng bình chọn:</span>
            <span className="value">{totalVotes}</span>
          </div>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <div className="voting-section">
          <h3>Kết quả bình chọn</h3>

          {topic.options && topic.options.length > 0 ? (
            <div className="options-voting">
              {topic.options.map((option, index) => {
                const votes = voteCounts[index] || 0;
                const percentage = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                const isSelected = selectedOption === index;

                return (
                  <div
                    key={index}
                    className={`option-item ${isSelected ? 'selected' : ''} ${userVoted ? 'disabled' : ''}`}
                    onClick={() => !userVoted && setSelectedOption(index)}
                  >
                    <div className="option-header">
                      <label className="option-label">
                        <input
                          type="radio"
                          name="option"
                          value={index}
                          checked={isSelected}
                          onChange={() => setSelectedOption(index)}
                          disabled={userVoted}
                        />
                        {option}
                      </label>
                      <span className="vote-count">{votes} bình chọn</span>
                    </div>

                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>

                    <div className="percentage">{percentage.toFixed(1)}%</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p>Không có lựa chọn nào</p>
          )}

          {!userVoted && topic.status === 'active' && (
            <button
              className="button button-primary button-large"
              onClick={handleVote}
              disabled={voting || selectedOption === null}
              style={{ marginTop: '20px' }}
            >
              {voting ? 'Đang bình chọn...' : '✓ Xác nhận bình chọn'}
            </button>
          )}

          {userVoted && (
            <div className="already-voted-message">
              <div>✓ Bạn đã bình chọn cho chủ đề này</div>
              <div>
                Lựa chọn của bạn:{' '}
                <strong>
                  {userVoteOptionIndex !== null && topic.options?.[userVoteOptionIndex]
                    ? topic.options[userVoteOptionIndex]
                    : 'Không xác định'}
                </strong>
              </div>
              <div>
                Mã giao dịch:{' '}
                {userVoteTxHash ? (
                  <a
                    href={`https://testnet.cronoscan.com/tx/${userVoteTxHash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {userVoteTxHash}
                  </a>
                ) : userVoteSource === 'onchain' ? (
                  'Mã giao dịch đã bị xoá'
                ) : (
                  'Không xác định'
                )}
              </div>
            </div>
          )}
        </div>

        <div className="voting-history-section">
          <h3>Lịch sử bình chọn</h3>
          <div className="history-table">
            <table>
              <thead>
                <tr>
                  <th>Địa chỉ ví</th>
                  <th>Lựa chọn</th>
                  <th>Thời gian</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {votes.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: '#999' }}>
                      Chưa có bình chọn nào
                    </td>
                  </tr>
                ) : (
                  votes.map((vote, index) => (
                    <tr key={index}>
                      <td className="address">
                        {vote.voter_address.substring(0, 6)}...{vote.voter_address.substring(vote.voter_address.length - 4)}
                      </td>
                      <td>{topic.options[vote.option_index]}</td>
                      <td>{formatVietnamDateTime(vote.timestamp)}</td>
                      <td>
                        <span className="status-badge confirmed">✓ Xác nhận</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="action-buttons">
          <button className="button button-secondary" onClick={() => navigate('/')}>
            ← Quay lại
          </button>
        </div>
      </div>
    </div>
  );
}

export default TopicDetail;
