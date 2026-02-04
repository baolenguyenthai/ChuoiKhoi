import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
      },
      production: {
        version: "0.8.28",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    hardhatOp: {
      type: "edr-simulated",
      chainType: "op",
    },
    cronos: {
      type: "http",
      chainType: "l1",
      url: "https://evm-t3.cronos.org",
      chainId: 338,
      accounts: ["0x39ca78e43c01ee19d471f2dc9feaaa907d4c88752ac8049271915de66140fff5"],
      timeout: 60000,
    },
  },
}); 
