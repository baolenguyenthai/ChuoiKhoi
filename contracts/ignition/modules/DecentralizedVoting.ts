import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("DecentralizedVotingModule", (m) => {
  const decentralizedVoting = m.contract("DecentralizedVoting");

  return { decentralizedVoting };
});