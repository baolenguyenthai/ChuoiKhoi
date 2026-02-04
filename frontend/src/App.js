import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Web3 from 'web3';
import axios from 'axios';
import Header from './components/Header';
import WalletConnect from './components/WalletConnect';
import TopicsList from './components/TopicsList';
import CreateTopic from './components/CreateTopic';
import TopicDetail from './components/TopicDetail';
import VotingHistory from './components/VotingHistory';
import './App.css';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

function App() {
  const [walletAddress, setWalletAddress] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [web3, setWeb3] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [networkInfo, setNetworkInfo] = useState(null);

  // Check if wallet is already connected
  useEffect(() => {
    checkWalletConnection();
  }, []);

  /**
   * Kiểm tra xem ví đã được kết nối chưa khi tải trang.
   */
  const checkWalletConnection = async () => {
    try {
      if (window.ethereum) {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          const address = accounts[0];
          setWalletAddress(address);
          setIsConnected(true);
          initializeWeb3(address);
          await connectWalletToBackend(address);
        }
      }
    } catch (err) {
      console.error('Error checking wallet connection:', err);
    }
  };

  /**
   * Khởi tạo instance Web3 và thiết lập các event listener.
   * @param {string} address - Địa chỉ ví của người dùng.
   */
  const initializeWeb3 = (address) => {
    if (window.ethereum) {
      const web3Instance = new Web3(window.ethereum);
      setWeb3(web3Instance);
      
      // Listen for account changes
      window.ethereum.on('accountsChanged', (accounts) => {
        if (accounts.length > 0) {
          setWalletAddress(accounts[0]);
        } else {
          disconnectWallet();
        }
      });

      // Listen for chain changes
      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    }
  };

  /**
   * Kết nối ví MetaMask với ứng dụng.
   */
  const connectWallet = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!window.ethereum) {
        setError('MetaMask is not installed. Please install it to continue.');
        return;
      }

      // Switch to Cronos Testnet
      await switchToCronosNetwork();

      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (accounts.length > 0) {
        const address = accounts[0];
        setWalletAddress(address);
        setIsConnected(true);
        initializeWeb3(address);
        await connectWalletToBackend(address);
      }
    } catch (err) {
      console.error('Error connecting wallet:', err);
      setError(err.message || 'Failed to connect wallet');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Kết nối ví với backend server.
   * @param {string} address - Địa chỉ ví cần kết nối.
   */
  const connectWalletToBackend = async (address) => {
    try {
      await axios.post(`${API_BASE_URL}/wallet/connect`, {
        walletAddress: address
      });
    } catch (err) {
      console.error('Error connecting to backend:', err);
    }
  };

  /**
   * Ngắt kết nối ví.
   */
  const disconnectWallet = () => {
    setWalletAddress(null);
    setIsConnected(false);
    setWeb3(null);
    setError(null);
  };

  /**
   * Lấy thông tin mạng blockchain hiện tại.
   */
  const getNetworkInfo = async () => {
    try {
      if (web3) {
        const chainId = await web3.eth.getChainId();
        const networkId = await web3.eth.net.getId();
        setNetworkInfo({
          chainId,
          networkId
        });
      }
    } catch (err) {
      console.error('Error getting network info:', err);
    }
  };

  /**
   * Chuyển đổi mạng sang Cronos Testnet.
   */
  const switchToCronosNetwork = async () => {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x152' }], // 338 in hex
      });
    } catch (switchError) {
      // This error code indicates that the chain has not been added to MetaMask.
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: '0x152',
                chainName: 'Cronos Testnet',
                nativeCurrency: {
                  name: 'CRO',
                  symbol: 'CRO',
                  decimals: 18,
                },
                rpcUrls: ['https://evm-t3.cronos.org'],
                blockExplorerUrls: ['https://testnet.cronoscan.com'],
              },
            ],
          });
        } catch (addError) {
          throw addError;
        }
      } else {
        throw switchError;
      }
    }
  };

  useEffect(() => {
    if (web3) {
      getNetworkInfo();
    }
  }, [web3]);

  return (
    <Router>
      <div className="App">
        <Header 
          walletAddress={walletAddress}
          isConnected={isConnected}
          onDisconnect={disconnectWallet}
        />

        {error && <div className="error-banner">{error}</div>}

        <main className="main-content">
          {!isConnected ? (
            <WalletConnect 
              onConnect={connectWallet}
              loading={loading}
            />
          ) : (
            <Routes>
              <Route path="/" element={<TopicsList walletAddress={walletAddress} />} />
              <Route path="/create" element={<CreateTopic walletAddress={walletAddress} />} />
              <Route path="/topic/:id" element={<TopicDetail walletAddress={walletAddress} web3={web3} />} />
              <Route path="/history" element={<VotingHistory walletAddress={walletAddress} />} />
            </Routes>
          )}
        </main>
      </div>
    </Router>
  );
}

export default App;
