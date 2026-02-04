const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();
const sqlite3 = require('sqlite3');
const path = require('path');
const { ethers } = require('ethers');

const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

const VN_DATE_TIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/**
 * Chuẩn hóa chuỗi thời gian ISO thành chuỗi thời gian địa phương.
 * @param {string} text - Chuỗi thời gian ISO cần chuẩn hóa.
 * @returns {string|null} Chuỗi thời gian địa phương hoặc null nếu không hợp lệ.
 */
const normalizeIsoToLocalText = (text) => {
  const trimmed = text.trim();
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed)) return null;
  const withoutZone = trimmed
    .replace(/[zZ]$/, '')
    .replace(/[+-]\d{2}:?\d{2}$/, '')
    .replace('T', ' ')
    .split('.')[0]
    .trim();
  return withoutZone || null;
};

/**
 * Phân tích chuỗi thời gian Việt Nam thành đối tượng Date.
 * @param {string} text - Chuỗi thời gian theo định dạng Việt Nam.
 * @returns {Date|null} Đối tượng Date hoặc null nếu không hợp lệ.
 */
const parseVietnamDateTimeString = (text) => {
  const match = text.match(VN_DATE_TIME_REGEX);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4] || 0);
  const minute = Number(match[5] || 0);
  const second = Number(match[6] || 0);
  const utcMs = Date.UTC(year, month - 1, day, hour - 7, minute, second);
  const date = new Date(utcMs);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Phân tích giá trị thời gian thành đối tượng Date.
 * @param {*} value - Giá trị thời gian cần phân tích (Date, number, string).
 * @returns {Date|null} Đối tượng Date hoặc null nếu không hợp lệ.
 */
const parseTimestampValue = (value) => {
  if (!value && value !== 0) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const text = String(value).trim();
  if (!text) return null;

  const normalizedLocal = normalizeIsoToLocalText(text);
  const vnDate = parseVietnamDateTimeString(normalizedLocal || text);
  if (vnDate) return vnDate;

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Định dạng đối tượng Date thành chuỗi thời gian Việt Nam.
 * @param {Date} date - Đối tượng Date cần định dạng.
 * @returns {string|null} Chuỗi thời gian Việt Nam hoặc null nếu không hợp lệ.
 */
const formatVietnamDateTime = (date) => {
  if (!date) return null;
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  return formatter.format(date);
};

/**
 * Chuyển đổi giá trị thời gian thành chuỗi thời gian Việt Nam.
 * @param {*} value - Giá trị thời gian cần chuyển đổi.
 * @returns {string|null} Chuỗi thời gian Việt Nam.
 */
const toVietnamDateTimeString = (value) => formatVietnamDateTime(parseTimestampValue(value));

/**
 * Chuyển đổi timestamp giây thành chuỗi thời gian Việt Nam.
 * @param {number} timestampSeconds - Timestamp tính bằng giây.
 * @returns {string|null} Chuỗi thời gian Việt Nam.
 */
const toVietnamDateTimeFromSeconds = (timestampSeconds) => {
  const date = new Date(Number(timestampSeconds) * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return formatVietnamDateTime(date);
};

const contractArtifactPath = path.join(
  __dirname,
  '..',
  'contracts',
  'artifacts',
  'contracts',
  'DecentralizedVoting.sol',
  'DecentralizedVoting.json'
);
let contractAbi = null;
try {
  // eslint-disable-next-line global-require
  contractAbi = require(contractArtifactPath).abi;
} catch (err) {
  console.warn('Không thể tải ABI contract:', err.message);
}

/**
 * Lấy instance của contract blockchain.
 * @returns {ethers.Contract|null} Instance của contract hoặc null nếu không thể kết nối.
 */
const getContract = () => {
  if (!process.env.BLOCKCHAIN_RPC_URL || !process.env.CONTRACT_ADDRESS) {
    console.log('[CRONOS TESTNET] ERROR: Thiếu cấu hình BLOCKCHAIN_RPC_URL hoặc CONTRACT_ADDRESS');
    return null;
  }
  if (!contractAbi) {
    console.log('[CRONOS TESTNET] ERROR: Thiếu contract ABI');
    return null;
  }

  console.log(`[CRONOS TESTNET] Kết nối RPC: ${process.env.BLOCKCHAIN_RPC_URL}`);
  console.log(`[CRONOS TESTNET] Contract address: ${process.env.CONTRACT_ADDRESS}`);

  const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
  return new ethers.Contract(process.env.CONTRACT_ADDRESS, contractAbi, provider);
};

/**
 * Đồng bộ chủ đề bình chọn từ blockchain vào cơ sở dữ liệu SQLite.
 * @param {string|number} topicId - ID của chủ đề cần đồng bộ.
 * @param {ethers.Contract} [contract] - Instance của contract (tùy chọn).
 * @returns {Promise<boolean>} True nếu đồng bộ thành công, false nếu thất bại.
 */
const syncTopicFromChain = async (topicId, contract) => {
  const contractInstance = contract || getContract();
  if (!contractInstance) return false;

  let topic;
  let options;

  try {
    console.log(`[CRONOS TESTNET] Đang tìm kiếm topic ID: ${topicId}`);
    topic = await contractInstance.getTopic(BigInt(topicId));
    options = await contractInstance.getTopicOptions(BigInt(topicId));

    console.log('');
    console.log(`[CRONOS TESTNET] ✅ TÌM THẤY TOPIC ${topicId}:`);
    console.log(`[CRONOS TESTNET]   Tiêu đề: "${topic.title || topic[1] || ''}"`);
    console.log(`[CRONOS TESTNET]   Người tạo: ${topic.creator || topic[3] || ''}`);
    console.log(`[CRONOS TESTNET]   Thời gian tạo: ${topic.createdAt || topic[4]}`);
    console.log(`[CRONOS TESTNET]   Mô tả: "${topic.description || topic[2] || ''}"`);
    console.log(`[CRONOS TESTNET]   Số lựa chọn: ${options ? options.length : 0}`);
    console.log(`[CRONOS TESTNET]   Trạng thái: ${topic.active || topic[6] ? 'Hoạt động' : 'Đã đóng'}`);
    console.log('');

  } catch (error) {
    console.log(`[CRONOS TESTNET] ERROR: Không tìm thấy topic ${topicId}:`, error.message);
    return false;
  }

  const onChainId = topic.id ?? topic[0] ?? topicId;
  const title = topic.title ?? topic[1] ?? '';
  const description = topic.description ?? topic[2] ?? '';
  const creator = topic.creator ?? topic[3] ?? '';
  const createdAt = topic.createdAt ?? topic[4];
  const active = topic.active ?? topic[6];
  const status = active ? 'active' : 'closed';
  const createdAtIso = createdAt ? toVietnamDateTimeFromSeconds(createdAt) : null;

  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO chu_de_binh_chon (ma_chu_de, tieu_de, mo_ta, dia_chi_tao, tao_luc, lua_chon, trang_thai)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(ma_chu_de) DO UPDATE SET
         tieu_de = excluded.tieu_de,
         mo_ta = excluded.mo_ta,
         dia_chi_tao = excluded.dia_chi_tao,
         tao_luc = excluded.tao_luc,
         lua_chon = excluded.lua_chon,
         trang_thai = excluded.trang_thai`,
      [
        String(onChainId),
        title,
        description,
        creator,
        createdAtIso,
        JSON.stringify(options || []),
        status
      ],
      function(err) {
        if (err) {
          console.log(`[CRONOS TESTNET] ERROR: Lỗi lưu topic ${topicId} vào database:`, err.message);
          return reject(err);
        }
        console.log(`[CRONOS TESTNET] Đã lưu topic ${topicId} vào database`);
        return resolve(true);
      }
    );
  });
};

/**
 * Đồng bộ tất cả chủ đề bình chọn từ blockchain vào cơ sở dữ liệu.
 * @returns {Promise<number>} Số lượng chủ đề đã được đồng bộ thành công.
 */
const syncAllTopicsFromChain = async () => {
  const contractInstance = getContract();
  if (!contractInstance) return 0;

  let total = 0;
  try {
    total = Number(await contractInstance.getTotalTopics());
    console.log('');
    console.log(`[CRONOS TESTNET] Tổng số topics trên blockchain: ${total}`);
    console.log('');
  } catch (error) {
    console.log('[CRONOS TESTNET] ERROR: Lỗi khi lấy tổng số topics:', error.message);
    return 0;
  }

  let synced = 0;
  for (let i = 0; i < total; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const ok = await syncTopicFromChain(i, contractInstance);
      if (ok) synced += 1;
    } catch (error) {
      console.log(`[CRONOS TESTNET] WARNING: Loi dong bo topic ${i}:`, error.message);
    }
  }

  console.log(`[CRONOS TESTNET] Đã đồng bộ ${synced}/${total} topics thành công`);
  return synced;
};

/**
 * Đồng bộ phiếu bầu của người dùng từ blockchain.
 * @param {string} walletAddress - Địa chỉ ví của người dùng.
 * @returns {Promise<number>} Số lượng phiếu bầu đã được đồng bộ.
 */
const syncUserVotesFromChain = async (walletAddress) => {
  const contractInstance = getContract();
  if (!contractInstance) return 0;
  if (!walletAddress) {
    console.log('[CRONOS TESTNET] ERROR: Thiếu địa chỉ ví để kiểm tra voting history');
    return 0;
  }

  console.log('');
  console.log(`[CRONOS TESTNET] 🔍 KIỂM TRA LỊCH SỬ VOTING CHO VÍ: ${walletAddress}`);
  console.log('');

  let total = 0;
  try {
    total = Number(await contractInstance.getTotalTopics());
    console.log(`[CRONOS TESTNET] Tổng số topics để kiểm tra voting: ${total}`);
  } catch (error) {
    console.log('[CRONOS TESTNET] ERROR: Lỗi khi lấy tổng số topics:', error.message);
    return 0;
  }

  let synced = 0;
  for (let i = 0; i < total; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const voted = await contractInstance.hasUserVoted(BigInt(i), walletAddress);
      if (voted) {
        console.log(`[CRONOS TESTNET] ✅ Ví ${walletAddress} đã vote cho topic ${i}`);
        // eslint-disable-next-line no-await-in-loop
        const updated = await syncVotesFromChain(i, contractInstance);
        synced += updated;
      } else {
        console.log(`[CRONOS TESTNET] ❌ Ví ${walletAddress} chưa vote cho topic ${i}`);
      }
    } catch (error) {
      console.log(`[CRONOS TESTNET] WARNING: Lỗi kiểm tra voting topic ${i} cho ví ${walletAddress}:`, error.message);
    }
  }

  console.log('');
  console.log(`[CRONOS TESTNET] 📊 KẾT QUẢ: Ví ${walletAddress} đã vote ${synced} topics`);
  console.log('');
  return synced;
};

/**
 * Đồng bộ phiếu bầu của một chủ đề từ blockchain vào cơ sở dữ liệu.
 * @param {string|number} topicId - ID của chủ đề.
 * @param {ethers.Contract} [contract] - Instance của contract (tùy chọn).
 * @returns {Promise<number>} Số lượng phiếu bầu đã được cập nhật.
 */
const syncVotesFromChain = async (topicId, contract) => {
  const contractInstance = contract || getContract();
  if (!contractInstance) return 0;

  console.log(`[CRONOS TESTNET] Đang đồng bộ phiếu bầu cho topic ${topicId}`);
  const onChainVotes = await contractInstance.getTopicVotes(BigInt(topicId));
  console.log(`[CRONOS TESTNET] Topic ${topicId} có ${onChainVotes.length} phiếu bầu trên blockchain`);

  const insertStmt = db.prepare(
    'INSERT INTO lich_su_binh_chon (ma_giao_dich, dia_chi_bau, ma_chu_de, chi_so_lua_chon, thoi_gian, trang_thai) VALUES (?, ?, ?, ?, ?, ?)'
  );

  let updated = 0;
  for (const vote of onChainVotes) {
    const voter = vote.voter || vote[0];
    const optionIndex = Number(vote.optionIndex ?? vote[2]);
    const timestamp = vote.timestamp ?? vote[3];
    if (!voter && voter !== '') continue;

    console.log(`[CRONOS TESTNET]   Voter: ${voter}, Option: ${optionIndex}, Time: ${timestamp}`);

    const syntheticHash = `onchain:${topicId}:${String(voter).toLowerCase()}`;
    const voteTime = timestamp ? toVietnamDateTimeFromSeconds(timestamp) : null;

    // eslint-disable-next-line no-await-in-loop
    const existing = await new Promise((resolve, reject) => {
      db.get(
        'SELECT ma_giao_dich FROM lich_su_binh_chon WHERE ma_chu_de = ? AND LOWER(dia_chi_bau) = LOWER(?) LIMIT 1',
        [topicId, voter],
        (err, row) => {
          if (err) return reject(err);
          return resolve(row || null);
        }
      );
    });

    if (existing && existing.ma_giao_dich && !String(existing.ma_giao_dich).startsWith('onchain:')) {
      // Giữ lại mã giao dịch gốc, chỉ cập nhật dữ liệu khác
      // eslint-disable-next-line no-await-in-loop
      const changes = await new Promise((resolve, reject) => {
        db.run(
          'UPDATE lich_su_binh_chon SET chi_so_lua_chon = ?, thoi_gian = ?, trang_thai = ? WHERE ma_chu_de = ? AND LOWER(dia_chi_bau) = LOWER(?)',
          [optionIndex, voteTime, 'confirmed', topicId, voter],
          function(err) {
            if (err) return reject(err);
            return resolve(this.changes || 0);
          }
        );
      });
      updated += changes;
      continue;
    }

    if (existing) {
      // eslint-disable-next-line no-await-in-loop
      const changes = await new Promise((resolve, reject) => {
        db.run(
          'UPDATE lich_su_binh_chon SET ma_giao_dich = ?, chi_so_lua_chon = ?, thoi_gian = ?, trang_thai = ? WHERE ma_chu_de = ? AND LOWER(dia_chi_bau) = LOWER(?)',
          [syntheticHash, optionIndex, voteTime, 'onchain', topicId, voter],
          function(err) {
            if (err) return reject(err);
            return resolve(this.changes || 0);
          }
        );
      });
      updated += changes;
      continue;
    }

    // eslint-disable-next-line no-await-in-loop
    const changes = await new Promise((resolve, reject) => {
      insertStmt.run(
        [syntheticHash, voter, topicId, optionIndex, voteTime, 'onchain'],
        function(err) {
          if (err) return reject(err);
          return resolve(this.changes || 0);
        }
      );
    });
    updated += changes;
  }

  insertStmt.finalize();
  return updated;
};

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Initialize SQLite database
const db = new sqlite3.Database(path.join(__dirname, 'voting.db'), (err) => {
  if (err) {
    console.error('Database connection failed:', err);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

// Initialize database tables
/**
 * Khởi tạo các bảng cơ sở dữ liệu SQLite.
 */
function initializeDatabase() {
  db.serialize(() => {
    // Bang chu de binh chon
    db.run(`CREATE TABLE IF NOT EXISTS chu_de_binh_chon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ma_chu_de TEXT UNIQUE NOT NULL,
      tieu_de TEXT NOT NULL,
      mo_ta TEXT,
      dia_chi_tao TEXT NOT NULL,
      tao_luc DATETIME DEFAULT (datetime('now', '+7 hours')),
      lua_chon TEXT NOT NULL,
      trang_thai TEXT DEFAULT 'active'
    )`);

    // Bang lich su binh chon
    db.run(`CREATE TABLE IF NOT EXISTS lich_su_binh_chon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ma_giao_dich TEXT UNIQUE NOT NULL,
      dia_chi_bau TEXT NOT NULL,
      ma_chu_de TEXT NOT NULL,
      chi_so_lua_chon INTEGER NOT NULL,
      thoi_gian DATETIME DEFAULT (datetime('now', '+7 hours')),
      trang_thai TEXT DEFAULT 'confirmed',
      FOREIGN KEY (ma_chu_de) REFERENCES chu_de_binh_chon(ma_chu_de)
    )`);

    // Bang phien nguoi dung
    db.run(`CREATE TABLE IF NOT EXISTS phien_nguoi_dung (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dia_chi_vi TEXT UNIQUE NOT NULL,
      ket_noi_luc DATETIME DEFAULT (datetime('now', '+7 hours')),
      hoat_dong_cuoi DATETIME DEFAULT (datetime('now', '+7 hours'))
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    )`);

    db.get('SELECT value FROM app_meta WHERE key = ?', ['timezone_migrated_vn'], (err, row) => {
      if (err) {
        console.error('Không thể kiểm tra trạng thái cập nhật múi giờ:', err.message);
        return;
      }

      if (row && row.value) return;

      db.serialize(() => {
        db.run("UPDATE chu_de_binh_chon SET tao_luc = datetime(tao_luc, '+7 hours') WHERE tao_luc IS NOT NULL");
        db.run("UPDATE lich_su_binh_chon SET thoi_gian = datetime(thoi_gian, '+7 hours') WHERE thoi_gian IS NOT NULL");
        db.run(
          "UPDATE phien_nguoi_dung SET ket_noi_luc = datetime(ket_noi_luc, '+7 hours'), hoat_dong_cuoi = datetime(hoat_dong_cuoi, '+7 hours') WHERE ket_noi_luc IS NOT NULL OR hoat_dong_cuoi IS NOT NULL"
        );
        db.run(
          "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('timezone_migrated_vn', datetime('now', '+7 hours'))"
        );
      });
    });
  });
}

// Mapper helpers
/**
 * Ánh xạ hàng cơ sở dữ liệu thành đối tượng chủ đề bình chọn.
 * @param {Object} row - Hàng từ cơ sở dữ liệu.
 * @returns {Object} Đối tượng chủ đề bình chọn.
 */
function mapTopicRow(row) {
  return {
    id: row.ma_chu_de,
    topic_id: row.ma_chu_de,
    title: row.tieu_de,
    description: row.mo_ta,
    creator_address: row.dia_chi_tao,
    created_at: row.tao_luc,
    options: JSON.parse(row.lua_chon),
    status: row.trang_thai
  };
}

/**
 * Ánh xạ hàng cơ sở dữ liệu thành đối tượng lịch sử bình chọn.
 * @param {Object} row - Hàng từ cơ sở dữ liệu.
 * @returns {Object} Đối tượng lịch sử bình chọn.
 */
function mapHistoryRow(row) {
  return {
    id: row.id,
    transaction_hash: row.ma_giao_dich,
    voter_address: row.dia_chi_bau,
    topic_id: row.ma_chu_de,
    option_index: row.chi_so_lua_chon,
    timestamp: row.thoi_gian,
    status: row.trang_thai
  };
}

/**
 * Ánh xạ hàng cơ sở dữ liệu thành đối tượng phiên người dùng.
 * @param {Object} row - Hàng từ cơ sở dữ liệu.
 * @returns {Object} Đối tượng phiên người dùng.
 */
function mapSessionRow(row) {
  return {
    id: row.id,
    wallet_address: row.dia_chi_vi,
    connected_at: row.ket_noi_luc,
    last_activity: row.hoat_dong_cuoi
  };
}

// Routes

/**
 * API endpoint: Lấy danh sách tất cả chủ đề bình chọn đang hoạt động.
 * GET /api/topics
 */
app.get('/api/topics', (req, res) => {
  const fetchTopics = () => {
    db.all('SELECT * FROM chu_de_binh_chon WHERE trang_thai = "active" ORDER BY tao_luc DESC', (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      const topics = rows.map(mapTopicRow);
      return res.json(topics);
    });
  };

  syncAllTopicsFromChain()
    .then(fetchTopics)
    .catch((err) => res.status(500).json({ error: err.message }));
});

/**
 * API endpoint: Lấy chi tiết một chủ đề bình chọn theo ID.
 * GET /api/topics/:id
 */
app.get('/api/topics/:id', (req, res) => {
  const { id } = req.params;

  syncTopicFromChain(id)
    .then(() => {
      db.get('SELECT * FROM chu_de_binh_chon WHERE ma_chu_de = ?', [id], (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        if (!row) {
          return res.status(404).json({ error: 'Topic not found' });
        }

        return res.json(mapTopicRow(row));
      });
    })
    .catch(() => res.status(404).json({ error: 'Topic not found' }));
});

/**
 * API endpoint: Tạo mới một chủ đề bình chọn.
 * POST /api/topics
 */
app.post('/api/topics', (req, res) => {
  const { title, description, creatorAddress, options, topicId: providedTopicId } = req.body;

  if (!title || !creatorAddress || !options || options.length === 0) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Allow client to supply topicId (from blockchain) to keep mapping in sync
  const topicId = providedTopicId || `topic_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const createdAt = formatVietnamDateTime(new Date());
  db.run(
    'INSERT INTO chu_de_binh_chon (ma_chu_de, tieu_de, mo_ta, dia_chi_tao, tao_luc, lua_chon) VALUES (?, ?, ?, ?, ?, ?)',
    [topicId, title, description || '', creatorAddress, createdAt, JSON.stringify(options)],
    function(err) {
      if (err) {
        // Handle unique constraint error clearly
        if (err.message && err.message.includes('UNIQUE')) {
          return res.status(409).json({ error: 'Topic ID already exists' });
        }
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        id: topicId,
        title,
        description,
        creatorAddress,
        options,
        createdAt,
        status: 'active'
      });
    }
  );
});

/**
 * API endpoint: Lấy lịch sử bình chọn của một người dùng theo địa chỉ ví.
 * GET /api/voting-history/:walletAddress
 */
app.get('/api/voting-history/:walletAddress', (req, res) => {
  const { walletAddress } = req.params;

  if (!walletAddress) {
    return res.status(400).json({ error: 'Wallet address required' });
  }

  const fetchHistory = () => {
    db.all(
      'SELECT * FROM lich_su_binh_chon WHERE LOWER(dia_chi_bau) = LOWER(?) ORDER BY thoi_gian DESC',
      [walletAddress],
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        return res.json(rows.map(mapHistoryRow));
      }
    );
  };

  syncUserVotesFromChain(walletAddress)
    .then(fetchHistory)
    .catch((err) => res.status(500).json({ error: err.message }));
});

/**
 * API endpoint: Lấy danh sách phiếu bầu cho một chủ đề.
 * GET /api/topics/:id/votes
 */
app.get('/api/topics/:id/votes', (req, res) => {
  const { id } = req.params;

  const fetchVotes = () => {
    db.all(
      'SELECT * FROM lich_su_binh_chon WHERE ma_chu_de = ? ORDER BY thoi_gian DESC',
      [id],
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        return res.json(rows.map(mapHistoryRow));
      }
    );
  };

  syncVotesFromChain(id)
    .then(fetchVotes)
    .catch((err) => res.status(500).json({ error: err.message }));
});

/**
 * API endpoint: Ghi nhận một phiếu bầu.
 * POST /api/vote
 */
app.post('/api/vote', (req, res) => {
  const { transactionHash, voterAddress, topicId, optionIndex } = req.body;

  if (!transactionHash || !voterAddress || !topicId || optionIndex === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const voteTime = formatVietnamDateTime(new Date());
  db.run(
    'INSERT INTO lich_su_binh_chon (ma_giao_dich, dia_chi_bau, ma_chu_de, chi_so_lua_chon, thoi_gian) VALUES (?, ?, ?, ?, ?)',
    [transactionHash, voterAddress, topicId, optionIndex, voteTime],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        id: this.lastID,
        transactionHash,
        voterAddress,
        topicId,
        optionIndex,
        timestamp: voteTime,
        status: 'confirmed'
      });
    }
  );
});

/**
 * API endpoint: Đồng bộ chủ đề và phiếu bầu từ blockchain.
 * POST /api/sync/topic/:id
 */
app.post('/api/sync/topic/:id', async (req, res) => {
  const { id } = req.params;

  if (!process.env.BLOCKCHAIN_RPC_URL || !process.env.CONTRACT_ADDRESS) {
    return res.status(500).json({ error: 'Missing blockchain configuration' });
  }

  if (!contractAbi) {
    return res.status(500).json({ error: 'Contract ABI not available' });
  }

  try {
    const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
    const contract = new ethers.Contract(process.env.CONTRACT_ADDRESS, contractAbi, provider);

    await syncTopicFromChain(id, contract);
    const inserted = await syncVotesFromChain(id, contract);

    return res.json({ status: 'ok', inserted });
  } catch (err) {
    console.error('Sync error:', err);
    return res.status(500).json({ error: 'Sync failed' });
  }
});

/**
 * API endpoint: Kết nối hoặc cập nhật phiên người dùng ví.
 * POST /api/wallet/connect
 */
app.post('/api/wallet/connect', (req, res) => {
  const { walletAddress } = req.body;

  if (!walletAddress) {
    return res.status(400).json({ error: 'Wallet address required' });
  }

  const connectedAt = formatVietnamDateTime(new Date());
  db.run(
    'INSERT OR REPLACE INTO phien_nguoi_dung (dia_chi_vi, ket_noi_luc, hoat_dong_cuoi) VALUES (?, ?, ?)',
    [walletAddress, connectedAt, connectedAt],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        walletAddress,
        connectedAt,
        status: 'connected'
      });
    }
  );
});

/**
 * API endpoint: Lấy thông tin ví của người dùng.
 * GET /api/wallet/:address
 */
app.get('/api/wallet/:address', (req, res) => {
  const { address } = req.params;

  db.get('SELECT * FROM phien_nguoi_dung WHERE dia_chi_vi = ?', [address], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!row) {
      return res.json({ status: 'not_connected' });
    }

    res.json(mapSessionRow(row));
  });
});

/**
 * API endpoint: Kiểm tra tình trạng hoạt động của server.
 * GET /api/health
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: toVietnamDateTimeString(new Date()),
    network: process.env.NETWORK_NAME || 'Development Network'
  });
});

// Error handling middleware
/**
 * Middleware xử lý lỗi toàn cục.
 */
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
  console.log('API endpoints ready');
  console.log(`Network: ${process.env.NETWORK_NAME || 'Development Network'}`);
  console.log(`Blockchain RPC: ${process.env.BLOCKCHAIN_RPC_URL || 'Not configured'}`);
  console.log(`Contract Address: ${process.env.CONTRACT_ADDRESS || 'Not configured'}`);
  console.log(`Server started at: ${toVietnamDateTimeString(new Date())}`);
});

// Graceful shutdown
/**
 * Xử lý tắt server một cách an toàn.
 */
process.on('SIGINT', () => {
  db.close(() => {
    console.log('Database connection closed');
    process.exit(0);
  });
});
