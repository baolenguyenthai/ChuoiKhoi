import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { formatVietnamDate, formatVietnamDateTime, parseTimestamp } from '../utils/time';
import './TopicsList.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function TopicsList({ walletAddress }) {
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [voteCounts, setVoteCounts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [userVotedTopics, setUserVotedTopics] = useState(new Set());

  useEffect(() => {
    fetchTopics();
  }, []);

  useEffect(() => {
    if (walletAddress) {
      fetchUserVotes();
    } else {
      setUserVotedTopics(new Set());
    }
  }, [walletAddress, topics]);

  /**
   * Lấy danh sách chủ đề bình chọn từ API.
   */
  const fetchTopics = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/topics?sync=1`);
      setTopics(response.data);
      
      // Fetch vote counts for each topic
      for (const topic of response.data) {
        fetchVoteCount(topic.topic_id || topic.id);
      }
    } catch (err) {
      console.error('Error fetching topics:', err);
      setError('Không thể tải danh sách chủ đề');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Lấy số lượng phiếu bầu cho một chủ đề.
   * @param {string} topicId - ID của chủ đề.
   */
  const fetchVoteCount = async (topicId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/topics/${topicId}/votes`);
      setVoteCounts(prev => ({
        ...prev,
        [topicId]: response.data.length
      }));
    } catch (err) {
      console.error('Error fetching vote count:', err);
    }
  };

  /**
   * Lấy danh sách chủ đề mà người dùng đã bình chọn.
   */
  const fetchUserVotes = async () => {
    if (!walletAddress) return;

    try {
      const response = await axios.get(`${API_BASE_URL}/voting-history/${walletAddress}`);
      const votedTopicIds = new Set(response.data.map(vote => vote.topic_id));
      setUserVotedTopics(votedTopicIds);
    } catch (err) {
      console.error('Error fetching user votes:', err);
      // Không hiển thị lỗi vì đây là tính năng phụ
    }
  };

  /**
   * Chuẩn hóa văn bản để tìm kiếm (loại bỏ dấu, chuyển về chữ thường).
   * @param {string} value - Văn bản cần chuẩn hóa.
   * @returns {string} Văn bản đã được chuẩn hóa.
   */
  const normalizeText = (value) => {
    if (!value) return '';
    return String(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  /**
   * Tính khoảng cách Levenshtein giữa hai chuỗi.
   * @param {string} a - Chuỗi thứ nhất.
   * @param {string} b - Chuỗi thứ hai.
   * @returns {number} Khoảng cách Levenshtein.
   */
  const levenshteinDistance = (a, b) => {
    if (a === b) return 0;
    if (!a) return b.length;
    if (!b) return a.length;

    const matrix = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
    for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;

    for (let i = 1; i <= a.length; i += 1) {
      for (let j = 1; j <= b.length; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[a.length][b.length];
  };

  /**
   * Tính điểm tương đồng giữa hai chuỗi.
   * @param {string} needle - Chuỗi tìm kiếm.
   * @param {string} haystack - Chuỗi được tìm kiếm.
   * @returns {number} Điểm tương đồng (0-1).
   */
  const getSimilarityScore = (needle, haystack) => {
    if (!needle || !haystack) return 0;
    if (haystack.includes(needle)) return 1;

    const needleTokens = needle.split(' ');
    const haystackTokens = haystack.split(' ');
    const tokenMatches = needleTokens.filter((token) => haystackTokens.includes(token)).length;
    if (tokenMatches === needleTokens.length && needleTokens.length > 0) {
      return 0.9;
    }

    const distance = levenshteinDistance(needle, haystack);
    const maxLength = Math.max(needle.length, haystack.length);
    return maxLength === 0 ? 0 : 1 - distance / maxLength;
  };

  const displayedTopics = useMemo(() => {
    const sortedByDate = [...topics].sort((a, b) => {
      const dateA = parseTimestamp(a.created_at)?.getTime() || 0;
      const dateB = parseTimestamp(b.created_at)?.getTime() || 0;
      return dateB - dateA;
    });

    const normalizedSearch = normalizeText(searchTerm);
    if (!normalizedSearch) return sortedByDate;

    return sortedByDate
      .map((topic) => {
        const titleText = normalizeText(topic.title);
        const score = getSimilarityScore(normalizedSearch, titleText);
        return { ...topic, __score: score };
      })
      .filter((topic) => topic.__score >= 0.45)
      .sort((a, b) => {
        if (b.__score !== a.__score) return b.__score - a.__score;
        const dateA = parseTimestamp(a.created_at)?.getTime() || 0;
        const dateB = parseTimestamp(b.created_at)?.getTime() || 0;
        return dateB - dateA;
      });
  }, [topics, searchTerm]);

  const groupedTopics = useMemo(() => {
    const groups = new Map();
    displayedTopics.forEach((topic) => {
      const label = formatVietnamDate(topic.created_at, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
      const key = label || 'Không rõ ngày';
      if (!groups.has(key)) {
        groups.set(key, {
          label: key,
          sortValue: parseTimestamp(topic.created_at)?.getTime() || 0,
          items: []
        });
      }
      groups.get(key).items.push(topic);
    });

    return Array.from(groups.values()).sort((a, b) => b.sortValue - a.sortValue);
  }, [displayedTopics]);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Đang tải danh sách bình chọn...</p>
      </div>
    );
  }

  return (
    <div className="topics-list">
      <div className="topics-header">
        <h2>Các chủ đề bình chọn hiện tại</h2>
        <Link to="/create" className="button button-primary">
          ➕ Tạo chủ đề mới
        </Link>
      </div>

      <div className="topics-actions">
        <div className="topics-search">
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Tìm kiếm chủ đề (tên gần giống)..."
            aria-label="Tìm kiếm chủ đề"
          />
          {searchTerm && (
            <button
              type="button"
              className="clear-search"
              onClick={() => setSearchTerm('')}
            >
              ✕
            </button>
          )}
        </div>
        <div className="topics-count">
          Hiển thị {displayedTopics.length} / {topics.length} chủ đề
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {topics.length === 0 ? (
        <div className="no-topics">
          <p>Chưa có chủ đề bình chọn nào. </p>
          <Link to="/create" className="button button-primary">
            Tạo chủ đề đầu tiên
          </Link>
        </div>
      ) : displayedTopics.length === 0 ? (
        <div className="no-topics">
          <p>Không tìm thấy chủ đề phù hợp với từ khóa đã nhập.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setSearchTerm('')}
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="topics-grouped">
          {groupedTopics.map((group) => (
            <div key={group.label} className="topics-day-group">
              <div className="topics-day-header">
                <span className="day-label">{group.label}</span>
                <span className="day-count">{group.items.length} chủ đề</span>
              </div>
              <div className="topics-grid">
                {group.items.map((topic) => (
                  <div key={topic.topic_id || topic.id} className="topic-card">
                    <div className="topic-header">
                      <h3>{topic.title}</h3>
                      <div className="topic-status-row">
                        <span className={`status ${topic.status}`}>
                          {topic.status === 'active' ? '🟢 Đang diễn ra' : '🔴 Đã đóng'}
                        </span>
                        {walletAddress && userVotedTopics.has(topic.topic_id || topic.id) && (
                          <span className="user-voted-indicator">
                            ✓ Bạn đã bình chọn
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="topic-description">{topic.description}</p>

                    <div className="topic-meta">
                      <div className="meta-item">
                        <span className="label">Người tạo:</span>
                        <span className="value">{topic.creator_address.substring(0, 6)}...{topic.creator_address.substring(topic.creator_address.length - 4)}</span>
                      </div>
                      <div className="meta-item">
                        <span className="label">Lượt bình chọn:</span>
                        <span className="value">{voteCounts[topic.topic_id || topic.id] || 0}</span>
                      </div>
                      <div className="meta-item">
                        <span className="label">Số lựa chọn:</span>
                        <span className="value">{(topic.options && topic.options.length) || 0}</span>
                      </div>
                    </div>

                    <div className="topic-date">
                      Tạo lúc: {formatVietnamDateTime(topic.created_at, { month: 'long' })}
                    </div>

                    <Link 
                      to={`/topic/${topic.topic_id || topic.id}`} 
                      className="button button-primary"
                    >
                      Xem chi tiết & Bình chọn
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TopicsList;
