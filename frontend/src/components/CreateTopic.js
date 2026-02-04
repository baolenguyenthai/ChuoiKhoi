import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ethers } from 'ethers';
import votingAbi from '../abi/DecentralizedVoting.json';
import './CreateTopic.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const CONTRACT_ADDRESS = process.env.REACT_APP_CONTRACT_ADDRESS;

function CreateTopic({ walletAddress }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    options: ['', '']
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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

  /**
   * Xử lý thay đổi giá trị của các trường input.
   * @param {Event} e - Sự kiện thay đổi.
   */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  /**
   * Xử lý thay đổi giá trị của một lựa chọn.
   * @param {number} index - Chỉ số của lựa chọn.
   * @param {string} value - Giá trị mới.
   */
  const handleOptionChange = (index, value) => {
    const newOptions = [...formData.options];
    newOptions[index] = value;
    setFormData(prev => ({
      ...prev,
      options: newOptions
    }));
  };

  /**
   * Thêm một lựa chọn mới vào danh sách.
   */
  const addOption = () => {
    setFormData(prev => ({
      ...prev,
      options: [...prev.options, '']
    }));
  };

  /**
   * Xóa một lựa chọn khỏi danh sách.
   * @param {number} index - Chỉ số của lựa chọn cần xóa.
   */
  const removeOption = (index) => {
    if (formData.options.length > 2) {
      setFormData(prev => ({
        ...prev,
        options: prev.options.filter((_, i) => i !== index)
      }));
    }
  };

  /**
   * Xử lý gửi form tạo chủ đề mới.
   * @param {Event} e - Sự kiện submit form.
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.title.trim()) {
      setError('Vui lòng nhập tiêu đề');
      return;
    }

    const validOptions = formData.options.filter(opt => opt.trim());
    if (validOptions.length < 2) {
      setError('Phải có ít nhất 2 lựa chọn');
      return;
    }

    if (!CONTRACT_ADDRESS) {
      setError('Thiếu cấu hình REACT_APP_CONTRACT_ADDRESS');
      return;
    }

    if (!walletAddress) {
      setError('Vui lòng kết nối ví trước khi tạo chủ đề');
      return;
    }

    try {
      setLoading(true);

      // Gửi giao dịch lên blockchain để MetaMask ghi nhận
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, votingAbi, signer);

      const tx = await contract.createTopic(formData.title, formData.description, validOptions);
      const receipt = await tx.wait();

      // Lấy topicId từ event TopicCreated
      let topicId = undefined;
      for (const log of receipt.logs || []) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed && parsed.name === 'TopicCreated') {
            topicId = parsed.args?.topicId?.toString();
            break;
          }
        } catch (_) {
          // skip non-matching logs
        }
      }

      // Nếu không parse được, fallback dùng block timestamp để đảm bảo không trống
      // Fallback dùng timestamp numeric để vẫn là BigInt-compatible
      const backendTopicId = topicId ?? `${Date.now()}`;

      // Lưu vào backend để frontend tiếp tục dùng API hiện tại
      await axios.post(`${API_BASE_URL}/topics`, {
        title: formData.title,
        description: formData.description,
        creatorAddress: walletAddress,
        options: validOptions,
        topicId: backendTopicId
      });

      alert(`Tạo chủ đề thành công! Tx: ${tx.hash}`);
      navigate('/');
    } catch (err) {
      console.error('Error creating topic:', err);
      if (isUserRejected(err)) {
        setError('Hành động bị huỷ bỏ');
        return;
      }
      const msg = err?.message || err.response?.data?.error;
      setError(msg || 'Lỗi khi tạo chủ đề');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-topic-container">
      <div className="create-topic-card">
        <h2>Tạo chủ đề bình chọn mới</h2>
        
        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="create-form">
          <div className="form-group">
            <label htmlFor="title">Tiêu đề chủ đề *</label>
            <input
              type="text"
              id="title"
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              placeholder="Ví dụ: Chọn logo mới cho công ty"
              maxLength={100}
            />
            <span className="char-count">{formData.title.length}/100</span>
          </div>

          <div className="form-group">
            <label htmlFor="description">Mô tả (tùy chọn)</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Nhập mô tả chi tiết cho chủ đề bình chọn..."
              rows="4"
              maxLength={500}
            />
            <span className="char-count">{formData.description.length}/500</span>
          </div>

          <div className="form-group">
            <label>Các lựa chọn *</label>
            <p className="hint">Tối thiểu 2 lựa chọn, tối đa 10 lựa chọn</p>
            
            <div className="options-container">
              {formData.options.map((option, index) => (
                <div key={index} className="option-input-group">
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => handleOptionChange(index, e.target.value)}
                    placeholder={`Lựa chọn ${index + 1}`}
                    maxLength={50}
                  />
                  {formData.options.length > 2 && (
                    <button
                      type="button"
                      className="button-remove"
                      onClick={() => removeOption(index)}
                      title="Xóa lựa chọn"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            {formData.options.length < 10 && (
              <button
                type="button"
                className="button button-secondary"
                onClick={addOption}
                style={{ marginTop: '10px', width: '100%' }}
              >
                + Thêm lựa chọn
              </button>
            )}
          </div>

          <div className="form-group">
            <label>Người tạo</label>
            <div className="read-only">
              {walletAddress}
            </div>
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="button button-primary button-large"
              disabled={loading}
            >
              {loading ? 'Đang tạo...' : '✓ Tạo chủ đề'}
            </button>
            <button
              type="button"
              className="button button-secondary button-large"
              onClick={() => navigate('/')}
              disabled={loading}
            >
              Hủy
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTopic;
